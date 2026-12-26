export default function App() {
  return (
    <div lang="en" className="flex min-h-svh flex-col bg-forest px-6 text-cream sm:px-12">
      <main className="flex flex-1 flex-col justify-center py-12">
        {/* Letters with a dot below: U+1EB8 (Ẹ) and U+1EB9 (ẹ). Keep line height
            loose enough that the dots are never clipped. */}
        <h1
          lang="yo"
          translate="no"
          className="text-[clamp(3.25rem,17vw,9rem)] leading-tight font-bold tracking-tight"
        >
          Ẹloqwẹns
        </h1>
        <p className="mt-3 text-xl text-gold sm:text-3xl">Practice speaking without fear.</p>
      </main>
      <footer className="py-6 text-sm text-cream/75">Built on AWS Amplify</footer>
    </div>
  )
}
