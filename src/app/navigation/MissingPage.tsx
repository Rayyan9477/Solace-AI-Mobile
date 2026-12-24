/** An address of something that is not there: deleted, or never was. */
import React from "react";

import { EmptyStateScreen } from "../../features/errors/screens/EmptyStateScreen";

export function MissingPage({
  what,
  text = "It may have been deleted, or written on another device. What you write stays on the device it was written on.",
  back,
  onBack,
  testID,
}: {
  /** e.g. "This entry" */
  what: string;
  text?: string;
  /** Where the button leads, e.g. "Back to journal". */
  back: string;
  onBack: () => void;
  testID: string;
}): React.ReactElement {
  return (
    <EmptyStateScreen
      bracketLabel="Not found"
      headline={{ first: what, second: "isn't here." }}
      subtitle={text}
      prompts={[]}
      ctaLabel={back}
      onCta={onBack}
      testID={testID}
    />
  );
}
