import React, { useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  ScrollView,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import Svg, { Path } from "react-native-svg";
const SvgC = Svg as any;
const PathC = Path as any;
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useQueryClient } from "@tanstack/react-query";
import { useGetContract, useSignContract } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

type Point = { x: number; y: number };
type Stroke = Point[];

const CANVAS_WIDTH = 320;
const CANVAS_HEIGHT = 180;

// ─── Pure-JS PNG encoder (no dependencies, works on web + native) ─────────────

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function adler32(data: Uint8Array): number {
  let a = 1, b = 0;
  for (let i = 0; i < data.length; i++) {
    a = (a + data[i]) % 65521;
    b = (b + a) % 65521;
  }
  return (b << 16) | a;
}

function makeChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = [type.charCodeAt(0), type.charCodeAt(1), type.charCodeAt(2), type.charCodeAt(3)];
  const chunk = new Uint8Array(4 + 4 + data.length + 4);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, data.length, false);
  chunk.set(typeBytes, 4);
  chunk.set(data, 8);
  const crcBuf = new Uint8Array(4 + data.length);
  crcBuf.set(typeBytes);
  crcBuf.set(data, 4);
  dv.setUint32(8 + data.length, crc32(crcBuf), false);
  return chunk;
}

function encodePng(rgba: Uint8Array, width: number, height: number): string {
  const SIG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdrData = new Uint8Array(13);
  const ihdrDv = new DataView(ihdrData.buffer);
  ihdrDv.setUint32(0, width, false);
  ihdrDv.setUint32(4, height, false);
  ihdrData[8] = 8; ihdrData[9] = 2; // bit depth 8, color type RGB
  const IHDR = makeChunk("IHDR", ihdrData);

  // Scanlines: filter byte (0x00) + RGB per row
  const stride = 1 + width * 3;
  const scanlines = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    scanlines[y * stride] = 0;
    for (let x = 0; x < width; x++) {
      const src = (y * width + x) * 4;
      const dst = y * stride + 1 + x * 3;
      scanlines[dst] = rgba[src];
      scanlines[dst + 1] = rgba[src + 1];
      scanlines[dst + 2] = rgba[src + 2];
    }
  }

  // zlib with store deflate (BTYPE=00) — valid, uncompressed
  const MAX_BLOCK = 65535;
  const nblocks = Math.max(1, Math.ceil(scanlines.length / MAX_BLOCK));
  let zlibSize = 2 + 4; // header + adler32
  for (let b = 0; b < nblocks; b++) {
    zlibSize += 5 + Math.min(MAX_BLOCK, scanlines.length - b * MAX_BLOCK);
  }
  const zlib = new Uint8Array(zlibSize);
  const zlibDv = new DataView(zlib.buffer);
  zlib[0] = 0x78; zlib[1] = 0x01;
  let pos = 2;
  for (let b = 0; b < nblocks; b++) {
    const start = b * MAX_BLOCK;
    const blockLen = Math.min(MAX_BLOCK, scanlines.length - start);
    zlib[pos++] = b === nblocks - 1 ? 1 : 0;
    zlibDv.setUint16(pos, blockLen, true); pos += 2;
    zlibDv.setUint16(pos, (~blockLen) & 0xffff, true); pos += 2;
    zlib.set(scanlines.slice(start, start + blockLen), pos);
    pos += blockLen;
  }
  zlibDv.setUint32(pos, adler32(scanlines), false);
  const IDAT = makeChunk("IDAT", zlib);

  const IEND = makeChunk("IEND", new Uint8Array(0));

  const total = SIG.length + IHDR.length + IDAT.length + IEND.length;
  const png = new Uint8Array(total);
  let off = 0;
  png.set(SIG, off); off += SIG.length;
  png.set(IHDR, off); off += IHDR.length;
  png.set(IDAT, off); off += IDAT.length;
  png.set(IEND, off);

  let binary = "";
  for (let i = 0; i < png.length; i++) binary += String.fromCharCode(png[i]);
  return `data:image/png;base64,${btoa(binary)}`;
}

// ─── Stroke rasterizer ────────────────────────────────────────────────────────

const BRUSH_RADIUS = 2;

function drawDisk(rgba: Uint8Array, cx: number, cy: number, w: number, h: number) {
  const x0 = Math.round(cx), y0 = Math.round(cy);
  for (let dy = -BRUSH_RADIUS; dy <= BRUSH_RADIUS; dy++) {
    for (let dx = -BRUSH_RADIUS; dx <= BRUSH_RADIUS; dx++) {
      if (dx * dx + dy * dy <= BRUSH_RADIUS * BRUSH_RADIUS) {
        const px = x0 + dx, py = y0 + dy;
        if (px < 0 || px >= w || py < 0 || py >= h) continue;
        const idx = (py * w + px) * 4;
        rgba[idx] = 26; rgba[idx + 1] = 26; rgba[idx + 2] = 26; rgba[idx + 3] = 255;
      }
    }
  }
}

function strokesToPngNative(strokes: Stroke[]): string {
  const rgba = new Uint8Array(CANVAS_WIDTH * CANVAS_HEIGHT * 4);
  rgba.fill(255);
  for (const stroke of strokes) {
    if (stroke.length === 0) continue;
    if (stroke.length === 1) {
      drawDisk(rgba, stroke[0].x, stroke[0].y, CANVAS_WIDTH, CANVAS_HEIGHT);
      continue;
    }
    for (let i = 0; i < stroke.length - 1; i++) {
      const x0 = stroke[i].x, y0 = stroke[i].y;
      const x1 = stroke[i + 1].x, y1 = stroke[i + 1].y;
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        drawDisk(rgba, x0 + t * (x1 - x0), y0 + t * (y1 - y0), CANVAS_WIDTH, CANVAS_HEIGHT);
      }
    }
  }
  return encodePng(rgba, CANVAS_WIDTH, CANVAS_HEIGHT);
}

function strokesToPngWeb(strokes: Stroke[]): string {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.strokeStyle = "#1a1a1a";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    if (stroke.length < 2) {
      if (stroke.length === 1) {
        ctx.beginPath();
        ctx.arc(stroke[0].x, stroke[0].y, 1.25, 0, Math.PI * 2);
        ctx.fillStyle = "#1a1a1a";
        ctx.fill();
      }
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(stroke[0].x, stroke[0].y);
    for (let i = 1; i < stroke.length; i++) ctx.lineTo(stroke[i].x, stroke[i].y);
    ctx.stroke();
  }
  return canvas.toDataURL("image/png");
}

function strokesToPngDataUrl(strokes: Stroke[]): string {
  if (Platform.OS === "web") {
    return strokesToPngWeb(strokes);
  }
  return strokesToPngNative(strokes);
}

// ─── SVG path string (for on-screen preview only) ────────────────────────────

function pointsToSvgPath(points: Point[]): string {
  if (points.length === 0) return "";
  if (points.length === 1)
    return `M ${points[0].x} ${points[0].y} L ${points[0].x + 0.1} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}`;
  }
  return d;
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ContractSignScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isSignedIn } = useAuth();
  const { contractId } = useLocalSearchParams<{ contractId: string }>();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const queryClient = useQueryClient();

  const id = Number(contractId);

  const { data: contract } = useGetContract(id, {
    query: { enabled: !!id && isSignedIn, queryKey: ["contract", id] },
  });

  const signMutation = useSignContract();

  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const currentStrokeRef = useRef<Point[]>([]);
  const [termsExpanded, setTermsExpanded] = useState(false);
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState("");

  const panGesture = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin((e) => {
      currentStrokeRef.current = [{ x: e.x, y: e.y }];
      setStrokes((prev) => [...prev, [{ x: e.x, y: e.y }]]);
    })
    .onUpdate((e) => {
      const newPt = { x: e.x, y: e.y };
      currentStrokeRef.current = [...currentStrokeRef.current, newPt];
      setStrokes((prev) => {
        const next = [...prev];
        next[next.length - 1] = [...currentStrokeRef.current];
        return next;
      });
    })
    .onEnd(() => {
      const finalStroke = [...currentStrokeRef.current];
      setStrokes((prev) => {
        const next = [...prev];
        next[next.length - 1] = finalStroke;
        return next;
      });
      currentStrokeRef.current = [];
    });

  function handleClear() {
    setStrokes([]);
    currentStrokeRef.current = [];
    setError("");
  }

  async function handleSubmit() {
    const hasContent = strokes.some((s) => s.length > 0);
    if (!hasContent) {
      setError("Desenhe sua assinatura antes de enviar.");
      return;
    }
    setError("");
    setSigning(true);
    try {
      const signatureImageBase64 = strokesToPngDataUrl(strokes);
      await signMutation.mutateAsync({ id, data: { signatureImageBase64 } });
      await queryClient.invalidateQueries({ queryKey: ["contract", id] });
      await queryClient.invalidateQueries({ queryKey: ["contracts"] });
      if (Platform.OS === "web") {
        window.alert("Contrato assinado com sucesso!");
      } else {
        Alert.alert("Assinado!", "Seu contrato foi assinado com sucesso.");
      }
      router.back();
    } catch {
      setError("Não foi possível enviar a assinatura. Tente novamente.");
    } finally {
      setSigning(false);
    }
  }

  const s = styles(colors);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[s.header, { paddingTop: topInset + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn} activeOpacity={0.7}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: colors.foreground }]}>Assinar contrato</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {contract && (
          <Text style={[s.contractTitle, { color: colors.foreground }]}>{contract.title}</Text>
        )}

        {/* Terms toggle */}
        {contract && (
          <View style={[s.termsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <TouchableOpacity
              onPress={() => setTermsExpanded((e) => !e)}
              activeOpacity={0.7}
              style={s.termsToggle}
            >
              <Text style={[s.termsToggleText, { color: colors.foreground }]}>
                Visualizar termos e condições
              </Text>
              <Feather
                name={termsExpanded ? "chevron-up" : "chevron-down"}
                size={18}
                color={colors.mutedForeground}
              />
            </TouchableOpacity>
            {termsExpanded && (
              <Text
                style={[s.termsText, { color: colors.foreground, borderTopColor: colors.border }]}
              >
                {contract.termsContent}
              </Text>
            )}
          </View>
        )}

        {/* Signature canvas */}
        <View>
          <Text style={[s.canvasLabel, { color: colors.mutedForeground }]}>
            Desenhe sua assinatura abaixo
          </Text>
          <View style={[s.canvasWrapper, { borderColor: colors.border }]}>
            <GestureDetector gesture={panGesture}>
              <View style={[s.canvas, { backgroundColor: "#fff" }]}>
                {/* SVG used only for on-screen preview — export is always PNG */}
                <SvgC
                  width={CANVAS_WIDTH}
                  height={CANVAS_HEIGHT}
                  style={{ position: "absolute", top: 0, left: 0 }}
                >
                  {strokes.map((stroke, idx) => (
                    <PathC
                      key={idx}
                      d={pointsToSvgPath(stroke)}
                      stroke="#1a1a1a"
                      strokeWidth={2.5}
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                </SvgC>
                {strokes.length === 0 && (
                  <Text style={s.placeholder}>Assine aqui</Text>
                )}
              </View>
            </GestureDetector>
          </View>
        </View>

        {error ? (
          <Text style={[s.error, { color: colors.destructive }]}>{error}</Text>
        ) : null}

        <TouchableOpacity
          style={[s.clearBtn, { borderColor: colors.border }]}
          onPress={handleClear}
          activeOpacity={0.7}
        >
          <Feather name="rotate-ccw" size={16} color={colors.mutedForeground} />
          <Text style={[s.clearBtnText, { color: colors.mutedForeground }]}>Refazer assinatura</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[s.submitBtn, { backgroundColor: colors.primary, opacity: signing ? 0.7 : 1 }]}
          onPress={handleSubmit}
          activeOpacity={0.85}
          disabled={signing}
        >
          {signing ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Feather name="send" size={18} color="#fff" />
              <Text style={s.submitBtnText}>Enviar</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function styles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingBottom: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      backgroundColor: colors.background,
    },
    backBtn: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    headerTitle: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
    },
    content: {
      padding: 16,
      gap: 16,
    },
    contractTitle: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      lineHeight: 22,
    },
    termsCard: {
      borderRadius: 12,
      borderWidth: 1,
      overflow: "hidden",
    },
    termsToggle: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    termsToggleText: {
      fontSize: 14,
      fontFamily: "Inter_500Medium",
    },
    termsText: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      lineHeight: 20,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    canvasLabel: {
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      marginBottom: 8,
    },
    canvasWrapper: {
      borderRadius: 12,
      borderWidth: 1.5,
      overflow: "hidden",
      alignSelf: "center",
      width: CANVAS_WIDTH,
    },
    canvas: {
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      alignItems: "center",
      justifyContent: "center",
    },
    placeholder: {
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: "#999",
    },
    error: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
    },
    clearBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderRadius: 10,
      borderWidth: 1,
      paddingVertical: 12,
    },
    clearBtnText: {
      fontSize: 14,
      fontFamily: "Inter_500Medium",
    },
    submitBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      borderRadius: 12,
      paddingVertical: 14,
    },
    submitBtnText: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
  });
}
