type OriginTrialMetaProps = {
  registrations: readonly string[];
};

/** React moves these to <head>. Each browser reads its own registration and ignores the rest. */
export function OriginTrialMeta({ registrations }: OriginTrialMetaProps) {
  return registrations.map((registration) => (
    <meta key={registration} httpEquiv="origin-trial" content={registration} />
  ));
}
