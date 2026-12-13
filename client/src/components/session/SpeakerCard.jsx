import Avatar from "../common/Avatar.jsx";
export default function SpeakerCard({ speaker }) {
  return (
    <article className="flex items-start gap-3 rounded-[28px] bg-surface p-4 sm:gap-5 sm:p-6">
      <div className="shrink-0 [&>span]:bg-[var(--tile-lime)]! [&>span]:text-[var(--tile-text)]! sm:[&>*]:size-16 sm:[&>*]:text-lg!">
        <Avatar name={speaker.name} src={speaker.profileImage} />
      </div>
      <div className="min-w-0 space-y-2">
        <h3 className="text-xl font-semibold tracking-tight">{speaker.name}</h3>
        <p className="text-sm text-ink-secondary">
          {[speaker.designation, speaker.organization]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className="max-w-prose whitespace-pre-line leading-relaxed text-ink-secondary">
          {speaker.biography}
        </p>
      </div>
    </article>
  );
}
