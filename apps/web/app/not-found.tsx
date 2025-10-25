import Image from "next/image";

export default function NotFound() {
  return (
    <div className="full grid place-items-center">
      <div className="-mt-6 flex flex-col items-center gap-6">
        <Image src="/bad.svg" alt="Not Found" width={96} height={96} />
        <h1 className="font-bold font-mono text-xl">404 - Page Not Found</h1>
      </div>
    </div>
  )
}
