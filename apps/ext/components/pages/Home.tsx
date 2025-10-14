
import MyList from '@/components/pages/MyList'
import { SignInIcon } from '@phosphor-icons/react'
import { useAccount, useConnect } from 'wagmi'

export default function Home() {
  const { isConnected } = useAccount()

  return isConnected ? <HomePage /> : <StartPage />
}

const StartPage = () => {
  const { connectAsync, connectors } = useConnect()
  const handleConnect = async () => {
    await connectAsync({ connector: connectors[0] })
  }

  return (
    <div className="grid h-full w-full place-items-center bg-main">
      <div className="px-5">
        <div className="flex flex-col items-center gap-12 text-center">
          <h1 className="font-mono text-lg leading-none">
            <pre className="hidden">yo!</pre>
            <pre>░█░█░█▀█░█</pre>
            <pre>░░█░░█░█░▀</pre>
            <pre>░░▀░░▀▀▀░▀</pre>
          </h1>
          <div className='flex flex-col items-center gap-4'>
            <img src={'./logo.svg'} alt="yo!" className="w-14" />
            <p className='text-lg'>Your onchain buddy</p>
          </div>
          <div className="w-full min-w-52">
            <button
              className="btn-outline w-full justify-between font-bold uppercase"
              type="button"
              onClick={handleConnect}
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

const HomePage = () => {
  return (
    <div>
      <div className="pt-14">
        <div className="h-1px border-black/50 border-t" />
        <MyList />
      </div>
    </div>
  )
}
