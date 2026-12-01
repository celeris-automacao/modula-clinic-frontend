import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function IndexRoute() {
  const { isSignedIn, isLoading, role } = useAuth();
  const colors = useColors();

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (isSignedIn) {
    if (role !== "patient") {
      // Any internal clinic staff role (profissional_saude, clinic_owner,
      // secretaria, and future staff roles) goes to the staff area, never
      // through the patient-only clinic-selection flow.
      return <Redirect href={"/(staff-tabs)/patients" as any} />;
    }
    return <Redirect href="/(tabs)" />;
  }

  return <Redirect href={"/welcome" as any} />;
}
