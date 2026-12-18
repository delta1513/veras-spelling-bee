import { HoneyJarIcon } from "./icons";

/** The honey jar picture, with honey filled to `fill` (0 to 1). */
export default function HoneyJar({
  fill,
  className,
}: {
  fill: number;
  className?: string;
}) {
  return <HoneyJarIcon fill={fill} className={className} />;
}
