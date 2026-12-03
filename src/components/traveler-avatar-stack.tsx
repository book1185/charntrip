type TravelerAvatar = {
  id: string;
  name: string;
  color: string;
};

type TravelerAvatarStackProps = {
  travelers: TravelerAvatar[];
  maxVisible?: number;
  size?: "default" | "small";
};

export function TravelerAvatarStack({
  travelers,
  maxVisible = 5,
  size = "default",
}: TravelerAvatarStackProps) {
  if (travelers.length === 0) return null;

  const names = travelers.map(({ name }) => name).join(", ");

  return (
    <span
      className={`traveler-avatar-stack${size === "small" ? " traveler-avatar-stack-small" : ""}`}
      role="img"
      aria-label={names}
      title={names}
    >
      {travelers.slice(0, maxVisible).map((traveler) => (
        <span
          className="traveler-stack-avatar"
          key={traveler.id}
          aria-hidden="true"
          style={{ backgroundColor: traveler.color }}
        >
          {traveler.name.trim().slice(0, 1).toUpperCase()}
        </span>
      ))}
      {travelers.length > maxVisible && (
        <span className="traveler-stack-overflow" aria-hidden="true">
          +{travelers.length - maxVisible}
        </span>
      )}
    </span>
  );
}
