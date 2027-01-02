/** Mina, some years after the fish. 100 by 100, with the yellow coat that she has outgrown twice. */
export function Mina({ age }: { readonly age: number }) {
  const older = age > 12;
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 100q4-26 30-30h16q26 4 30 30z" fill="#f2b632" />
      <path d="M40 70l10 12 10-12v-8H40z" fill="#c98b66" />
      <path d="M40 71l10 14 10-14 8 3-18 20-18-20z" fill="#d99a20" />
      <path
        d={
          older
            ? 'M24 46q-2-34 26-34t26 34q4 18 0 30-8 4-10-4V44H34v28q-2 8-10 4-4-12 0-30z'
            : 'M26 46q-4-32 24-32t24 32l-6 6H32z'
        }
        fill="#3b2416"
      />
      {!older && (
        <path
          d="M27 48q-14 6-10 22M73 48q14 6 10 22"
          stroke="#3b2416"
          strokeWidth="9"
          fill="none"
        />
      )}
      <path d="M31 44q0-22 19-22t19 22-5 24-14 8-14-8-5-24z" fill="#d79c76" />
      <path d="M30 42q4-20 22-21 14 0 18 20-12-2-20-12-6 10-20 13z" fill="#4a2e1c" />
      <path d="M36 42q5-3 9 0M55 42q5-3 9 0" stroke="#3b2416" strokeWidth="2.200" fill="none" />
      <circle cx="41" cy="49" r="3" fill="#2a1a12" />
      <circle cx="59" cy="49" r="3" fill="#2a1a12" />
      <circle cx="42" cy="48" r="1" fill="#fff" />
      <circle cx="60" cy="48" r="1" fill="#fff" />
      <path d="M49 52q-2 5 2 5" stroke="#b47650" strokeWidth="2" fill="none" />
      <path d="M43 63q7 6 14 0" stroke="#7c3a2c" strokeWidth="2.400" fill="none" />
      <g fill="#b47650">
        <circle cx="37" cy="56" r="1" />
        <circle cx="41" cy="58" r="1" />
        <circle cx="59" cy="58" r="1" />
        <circle cx="63" cy="56" r="1" />
      </g>
      {/* Somebody in mission control has lent her a headset. */}
      <path d="M29 48q-2-28 21-28t21 28" stroke="#2f6fb0" strokeWidth="3.500" fill="none" />
      <path d="M26 44h6v13h-6zM68 44h6v13h-6z" fill="#2f6fb0" />
      <path d="M71 57q-2 11-13 11" stroke="#2f6fb0" strokeWidth="2" fill="none" />
    </g>
  );
}
