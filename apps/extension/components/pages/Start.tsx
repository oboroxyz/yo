import { SignInIcon } from '@phosphor-icons/react'
import { useConnect } from 'wagmi'

export default function StartPage() {
  const { connectAsync, connectors } = useConnect()
  const handleConnect = async () => {
    await connectAsync({ connector: connectors[0] })
  }

  return (
    <div className="p-2">
      <div className="grid min-h-128 w-full place-items-center rounded-2xl bg-main text-black px-5">
        <div className="flex flex-col items-center gap-12 text-center">
          <h1 className="font-mono text-lg leading-none">
            <pre className="hidden">yo!</pre>
            <pre>░█░█░█▀█░█</pre>
            <pre>░░█░░█░█░▀</pre>
            <pre>░░▀░░▀▀▀░▀</pre>
          </h1>
          <div className="flex flex-col items-center gap-4">
            <img src={'./logo.svg'} alt="yo!" className="w-14" />
            <p className="text-lg">Your onchain buddy</p>
          </div>
          <div className="w-full min-w-48">
            <button
              className="btn-outline w-full justify-between font-bold border-black"
              type="button"
              onClick={() => handleConnect()}
            >
              Signin
              <SignInIcon size={22} weight="bold" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
