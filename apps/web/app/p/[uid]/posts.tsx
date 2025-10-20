"use client";
import { ArrowUpRightIcon, CalendarIcon, ScissorsIcon, TagIcon, UserIcon } from "@phosphor-icons/react";
import DarkModeButton from "@yo-box/extension/components/DarkModeButton";
import { useEffect, useState } from "react";

type AttestationData = {
  uid: string;
  attester: string;
  recipient: string;
  schema: string;
  time: number;
  expirationTime: number;
  revoked: boolean;
  data: {
    url: string;
    comment: string;
    tags: string;
  };
};

export default function PostsPage({ uid }: { uid: string }) {
  const [attestation, setAttestation] = useState<AttestationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAttestationData(uid);
  }, [uid, fetchAttestationData]);

  const fetchAttestationData = async (attestationUid: string) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/attestation/${attestationUid}`);

      if (!response.ok) {
        throw new Error("Failed to fetch attestation");
      }

      const data = await response.json();
      setAttestation(data);
    } catch (error) {
      console.error("Error fetching attestation:", error);
      setError(error instanceof Error ? error.message : "Failed to load attestation");
    } finally {
      setLoading(false);
    }
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-purple-600 border-b-2"></div>
          <p className="mt-4 text-gray-600">Loading attestation...</p>
        </div>
      </div>
    );
  }

  if (error || !attestation) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <ScissorsIcon size={48} className="mx-auto mb-4 text-gray-400" />
          <h2 className="mb-2 font-semibold text-gray-700 text-xl">Attestation Not Found</h2>
          <p className="text-gray-500">{error || "This attestation does not exist"}</p>
        </div>
      </div>
    );
  }

  const tags = attestation.data.tags ? attestation.data.tags.split(",").map(t => t.trim()).filter(Boolean) : [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-blue-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <DarkModeButton />

      {/* Header */}
      <div className="container mx-auto max-w-3xl px-4 py-8">
        <div className="mb-8 flex items-center gap-3">
          <ScissorsIcon size={32} weight="fill" className="text-purple-600" />
          <h1 className="font-bold text-2xl">Clip Attestation</h1>
        </div>

        {/* Main Card */}
        <div className="overflow-hidden rounded-2xl bg-white shadow-lg dark:bg-gray-800">
          {/* Attestation Info */}
          <div className="bg-gradient-to-r from-purple-600 to-blue-600 p-6 text-white">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm opacity-90">Attestation UID</span>
              <button
                onClick={() => navigator.clipboard.writeText(uid)}
                className="rounded-lg bg-white/20 px-3 py-1 text-xs transition hover:bg-white/30"
              >
                Copy
              </button>
            </div>
            <p className="break-all font-mono text-sm">{uid}</p>
          </div>

          {/* Clip Content */}
          <div className="space-y-6 p-6">
            {/* URL */}
            <div>
              <label className="mb-2 block text-gray-500 text-sm dark:text-gray-400">Clipped URL</label>
              <a
                href={attestation.data.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start justify-between gap-4 rounded-lg border-2 border-gray-200 p-4 transition-colors hover:border-purple-400 dark:border-gray-600 dark:hover:border-purple-500"
              >
                <span className="break-all text-blue-600 dark:text-blue-400">{attestation.data.url}</span>
                <ArrowUpRightIcon
                  size={20}
                  className="flex-shrink-0 text-gray-400 transition-colors group-hover:text-purple-600"
                />
              </a>
            </div>

            {/* Comment */}
            {attestation.data.comment && (
              <div>
                <label className="mb-2 block text-gray-500 text-sm dark:text-gray-400">Comment</label>
                <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-900">
                  <p className="text-gray-700 italic dark:text-gray-300">"{attestation.data.comment}"</p>
                </div>
              </div>
            )}

            {/* Tags */}
            {tags.length > 0 && (
              <div>
                <label className="mb-2 flex items-center gap-2 text-gray-500 text-sm dark:text-gray-400">
                  <TagIcon size={16} />
                  Tags
                </label>
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center rounded-full bg-purple-100 px-3 py-1 font-medium text-purple-700 text-sm dark:bg-purple-900 dark:text-purple-300"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Metadata */}
            <div className="space-y-3 border-t pt-6 dark:border-gray-700">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                  <UserIcon size={16} />
                  Attester
                </span>
                <span className="font-mono">{formatAddress(attestation.attester)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                  <UserIcon size={16} />
                  Recipient
                </span>
                <span className="font-mono">{formatAddress(attestation.recipient)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                  <CalendarIcon size={16} />
                  Created
                </span>
                <span>{formatDate(attestation.time)}</span>
              </div>
              {attestation.revoked && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-900/20">
                  <p className="font-medium text-red-600 text-sm dark:text-red-400">
                    ⚠️ This attestation has been revoked
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-4 bg-gray-50 p-6 dark:bg-gray-900">
            <a
              href={`https://base-sepolia.easscan.org/attestation/view/${uid}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 rounded-lg bg-purple-600 px-4 py-2 text-center font-medium text-white transition hover:bg-purple-700"
            >
              View on EAS Explorer
            </a>
            <button
              onClick={() => window.open(attestation.data.url, "_blank")}
              className="flex-1 rounded-lg border-2 border-purple-600 px-4 py-2 font-medium text-purple-600 transition hover:bg-purple-50 dark:text-purple-400 dark:hover:bg-purple-900/20"
            >
              Visit URL
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}