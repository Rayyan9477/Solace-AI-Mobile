/** The short check from onboarding, for whoever skipped it or wants a new one. */
import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { NavigationProp, ParamListBase } from "@react-navigation/native";

import type { AssessmentParamList } from "../../../shared/types/navigation";
import {
  AssessmentIntroRoute,
  AssessmentProvider,
  AssessmentQuestionRoute,
  AssessmentResultsRoute,
} from "../Assessment";
import { closeFlow } from "../closeFlow";

const Stack = createNativeStackNavigator<AssessmentParamList>();

/** The pages are one level down, and the whole dialog is to close. */
const leave = (page: NavigationProp<ParamListBase>): void => closeFlow(page.getParent() ?? page);

export function CheckStack(): React.ReactElement {
  return (
    <AssessmentProvider onLeave={leave} onNext={leave}>
      <Stack.Navigator screenOptions={{ animation: "slide_from_right", headerShown: false }}>
        <Stack.Screen name="AssessmentIntro" component={AssessmentIntroRoute} />
        <Stack.Screen name="AssessmentQuestion" component={AssessmentQuestionRoute} />
        <Stack.Screen name="AssessmentResults" component={AssessmentResultsRoute} />
      </Stack.Navigator>
    </AssessmentProvider>
  );
}
