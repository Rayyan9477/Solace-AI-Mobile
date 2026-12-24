/** The short check from onboarding, for whoever skipped it or wants a new one. */
import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  StackActions,
  type NavigationProp,
  type ParamListBase,
} from "@react-navigation/native";

import type { NextStep } from "../../../features/assessment/utils/whatToSay";
import type { AssessmentParamList, RootStackParamList } from "../../../shared/types/navigation";
import {
  AssessmentIntroRoute,
  AssessmentProvider,
  AssessmentQuestionRoute,
  AssessmentResultsRoute,
} from "../Assessment";
import { closeFlow } from "../closeFlow";
import { practiceRoute } from "../practiceRoute";

const Stack = createNativeStackNavigator<AssessmentParamList>();

/** The pages are one level down, and the whole dialog is to close. */
const leave = (page: NavigationProp<ParamListBase>): void => closeFlow(page.getParent() ?? page);

/** Closes the dialog on the way to what was suggested. */
function follow(page: NavigationProp<ParamListBase>, step: NextStep): void {
  const root = page.getParent() as unknown as NavigationProp<RootStackParamList>;
  if (step.kind === "practice") {
    root.dispatch(StackActions.replace("MindfulModal", practiceRoute(step.practiceId)));
    return;
  }
  const to =
    step.kind === "check-in"
      ? { params: { initial: false, screen: "MoodSelector" }, screen: "MoodTab" }
      : { params: { initial: false, screen: "CreateJournalEntry" }, screen: "JournalTab" };
  root.navigate("MainFlow", to as RootStackParamList["MainFlow"], { pop: true });
}

export function CheckStack(): React.ReactElement {
  return (
    <AssessmentProvider onLeave={leave} onNext={leave} onStep={follow}>
      <Stack.Navigator screenOptions={{ animation: "slide_from_right", headerShown: false }}>
        <Stack.Screen name="AssessmentIntro" component={AssessmentIntroRoute} />
        <Stack.Screen name="AssessmentQuestion" component={AssessmentQuestionRoute} />
        <Stack.Screen name="AssessmentResults" component={AssessmentResultsRoute} />
      </Stack.Navigator>
    </AssessmentProvider>
  );
}
