import {
  StackActions,
  type NavigationProp,
  type ParamListBase,
} from "@react-navigation/native";

/**
 * Close a dialog such as crisis support or sleep.
 *
 * Opened from a link while signed out there is nothing underneath, so going
 * back would do nothing and strand the person here. The root's first route is
 * always the current flow (sign-in, onboarding or main), so go there.
 */
export function closeFlow(navigation: NavigationProp<ParamListBase>): void {
  if (navigation.canGoBack()) {
    navigation.goBack();
    return;
  }
  const root = navigation.getParent() ?? navigation;
  const flow = root.getState().routeNames[0];
  if (flow) root.dispatch(StackActions.replace(flow));
}
