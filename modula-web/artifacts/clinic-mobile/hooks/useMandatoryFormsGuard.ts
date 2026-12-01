import { useEffect } from "react";
import { router } from "expo-router";
import { useListMyForms, getListMyFormsQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";

const QUERY_PARAMS = { mandatory: true, answered: false } as const;

/**
 * Guards the entire (tabs) group against patients who have unanswered mandatory
 * forms.  When the server confirms at least one pending mandatory form exists,
 * the patient is immediately redirected to /questionnaire — they cannot interact
 * with any tab until all mandatory forms are answered.
 *
 * The query is enabled only once isSignedIn is true and the user is a patient,
 * so it never fires on unauthenticated screens and never races with token
 * restoration from AsyncStorage.
 *
 * After the patient submits the last form, questionnaire.tsx invalidates
 * getListMyFormsQueryKey({}) which causes this query to refetch.  When it
 * returns an empty list the redirect stops firing and the patient lands back on
 * the normal tab flow.
 */
export function useMandatoryFormsGuard() {
  const { isSignedIn, role } = useAuth();
  const isPatient = isSignedIn && role === "patient";

  const { data, isSuccess } = useListMyForms(QUERY_PARAMS, {
    query: {
      enabled: isPatient,
      staleTime: 30_000,
      queryKey: getListMyFormsQueryKey(QUERY_PARAMS),
    },
  });

  useEffect(() => {
    if (isSuccess && (data?.length ?? 0) > 0) {
      router.replace("/questionnaire?mandatory=1" as any);
    }
  }, [isSuccess, data]);
}
