import React from "react";
import { Image, StyleSheet, View } from "react-native";

interface Props {
  height?: number;
  width?: number;
}

export function ClinicaInBoxLogo({ height = 48, width = 200 }: Props) {
  return (
    <View style={{ width, height }}>
      <Image
        source={require("../assets/images/clinica-in-box-logo.png")}
        style={styles.img}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  img: {
    width: "100%",
    height: "100%",
  },
});
