export default function PostLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <main className="container mx-auto max-w-screen-xs">
      {children}
    </main>
  )
}
