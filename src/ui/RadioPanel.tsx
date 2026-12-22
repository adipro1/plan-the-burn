import { en } from '../text/en.ts';
import { useRadioCall } from './useRadio.ts';

/** The team's latest call. It never covers a control and nothing waits for it. */
export function RadioPanel() {
  const call = useRadioCall((s) => s.call);
  const speaker = call && en.radio.speakers[call.speaker];
  return (
    <section
      aria-label={en.radio.label}
      aria-live="polite"
      className="pointer-events-none md:rounded-sm md:bg-ground/80 md:has-[p]:p-4"
    >
      {call && speaker && (
        <div key={call.text} className="radio-call">
          <p className="text-sm">
            <span className="font-medium">{speaker.name}</span>
            <span className="text-muted"> {speaker.role}</span>
          </p>
          <p className="mt-1 text-pretty">{call.text}</p>
        </div>
      )}
    </section>
  );
}
