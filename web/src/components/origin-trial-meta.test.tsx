import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { OriginTrialMeta } from "./origin-trial-meta";

test("writes one origin-trial tag per browser registration", () => {
  const html = renderToStaticMarkup(<OriginTrialMeta registrations={["chrome+a=", "edge+b="]} />);

  expect(html).toBe(
    '<meta http-equiv="origin-trial" content="chrome+a="/><meta http-equiv="origin-trial" content="edge+b="/>',
  );
});

test("writes nothing without registrations", () => {
  expect(renderToStaticMarkup(<OriginTrialMeta registrations={[]} />)).toBe("");
});
