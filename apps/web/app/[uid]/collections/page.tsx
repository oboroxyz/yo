"use server";
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import UserPage from "./../user";

type Props = {
  params: Promise<{ uid: string }>;
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const { uid } = await params;
  return {
    title: `${uid || 'someone'} on yo!`
  };
};

export default async function User({
  params,
}:
  Props
) {
  const { uid } = await params;
  const isEnsName = /^[a-zA-Z0-9-]{3,}\.(base\.eth|eth)$/
  if (!isEnsName.test(uid)) {
    notFound();
  }

  return (
    <div className="container mx-auto min-w-screen-sm">
      <UserPage params={{ uid }} />
    </div>
  );
}
