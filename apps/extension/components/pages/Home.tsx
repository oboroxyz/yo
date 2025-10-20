
import { SignInIcon } from '@phosphor-icons/react'
import MyList from '@/components/pages/MyList'

export default function Home() {
  return <StartPage />
}

const StartPage = () => {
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
  retu_HomePage
    <div>
      <div className="pt-14">
        <div className="h-1px border-black/50 border-t" />
        <MyList />
      </div>
    </div>
  )
}
