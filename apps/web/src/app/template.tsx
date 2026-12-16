/** Opacity keeps sticky descendants in the viewport's coordinate system. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="app-route-enter">{children}</div>;
}
