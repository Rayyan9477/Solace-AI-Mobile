/** What a page shows until its data is there, or cannot be read. */
import React from "react";

import {
  ScreenSkeleton as Skeleton,
  type ScreenSkeletonProps,
} from "../../shared/components/primitives/ScreenSkeleton";
import { TroubleScreen } from "../CrashScreen";
import { useReadTrouble, useRepositories } from "../providers/RepositoryProvider";

/** By then something is wrong, even if nothing has said so. */
const TOO_LONG_MS = 15_000;

export function ScreenSkeleton(props: ScreenSkeletonProps): React.ReactElement {
  const { failed, retry } = useRepositories();
  const { hasTrouble } = useReadTrouble();
  const [isTooLong, setIsTooLong] = React.useState(false);
  React.useEffect(() => {
    const timer = setTimeout(() => setIsTooLong(true), TOO_LONG_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!failed && !hasTrouble && !isTooLong) return <Skeleton {...props} />;
  return (
    <TroubleScreen
      testID="load-trouble"
      title="This page can't be shown right now"
      text="What it needs can't be read. What you saved before has not been touched."
      onRetry={() => {
        setIsTooLong(false);
        retry();
      }}
    />
  );
}
