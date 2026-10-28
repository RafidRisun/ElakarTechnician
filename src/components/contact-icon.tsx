/** Provider cards and profile summaries share the same platform-aware field icons. */
import InfoIcon from "./info-icon";

export default function ContactIcon({
  kind,
  size,
}: {
  kind: "area" | "phone";
  size: number;
}) {
  return <InfoIcon name={kind} size={size} />;
}
