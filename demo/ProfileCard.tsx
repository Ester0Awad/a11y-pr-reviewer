type Props = { name: string; avatarUrl: string; onClose: () => void };

export function ProfileCard({ name, avatarUrl, onClose }: Props) {
  return (
    <section className="profile-card">
      <img src={avatarUrl} alt="image of profile picture" />
      <h2>{name}</h2>
      <button onClick={onClose}>
        <svg width="16" height="16" />
      </button>
      <label>
        Bio <textarea name="bio" />
      </label>
      <img src="/divider.svg" alt="" />
    </section>
  );
}
