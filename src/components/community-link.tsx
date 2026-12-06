export function CommunityLink({
  href,
  className,
}: {
  href: string | null;
  className?: string;
}) {
  if (!href) return null;
  return (
    <a href={href} className={className} rel="noopener noreferrer">
      Learn more and join the community
    </a>
  );
}
