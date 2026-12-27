const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const isDigit = (ch: string) => ch >= "0" && ch <= "9";

/**
 * Text whose digits roll like a petrol-pump meter (premium touch,
 * 2026-12-23; the user picked the "Rolling Number" effect). Letters and
 * spaces stay still; only 0–9 move.
 *
 * - The server already renders the REAL value, so nothing wrong is ever
 *   shown — CSS just rolls the digits in from 0 on first paint, and a CSS
 *   transition rolls them when the value changes (e.g. Realtime stock).
 * - No JavaScript and no package: it works in server and client components.
 * - Screen readers get the plain text once; the moving copy is hidden.
 * - Phones set to "reduce motion" see the number without movement.
 */
export function RollingText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const chars = [...text];
  const digitTotal = chars.filter(isDigit).length;
  let order = 0;
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="rs-roll">
        {chars.map((ch, i) => {
          if (!isDigit(ch)) return <span key={`c${i}`}>{ch}</span>;
          const n = order++;
          // Keyed from the right, so 9 → 10 keeps the ones digit in place.
          return (
            <span key={`d${digitTotal - n}`} className="rs-roll-digit">
              <span className="invisible">{ch}</span>
              <span
                className="rs-roll-col"
                style={{
                  transform: `translateY(-${Number(ch) * 10}%)`,
                  animationDelay: `${n * 70}ms`,
                }}
              >
                {DIGITS.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
