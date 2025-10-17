"use server";
import type { Metadata } from 'next';

type Props = {
  params: Promise<{ url: string }>;
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { url } = await params;
  return {
    title: `[yo!] ${url || ''}`
  };
};

export default async function User({
  params,
}:
  Props
) {
  const { url } = await params;

  return (
    <div className="container mx-auto min-w-screen-sm">
      {url}
    </div>
  );
}
