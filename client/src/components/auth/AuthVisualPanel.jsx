import conference from "../../assets/images/expos/conference.webp";

export default function AuthVisualPanel() {
  return (
    <picture className="relative hidden self-stretch lg:block">
      <source media="(min-width: 1024px)" srcSet={conference} />
      <img
        src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E"
        alt="Audience at a conference"
        className="absolute inset-0 h-full w-full rounded-[26px] object-cover"
        width="1000"
        height="750"
      />
    </picture>
  );
}
