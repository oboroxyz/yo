"use client";
import DarkModeButton from "@yo-box/libs/components/DarkModeButton";
import { ArrowUpRightIcon, BookmarkIcon, CalendarIcon, TagIcon, UserIcon } from "@phosphor-icons/react";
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
  }, [uid]);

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
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading attestation...</p>
        </div>
      </div>
    );
  }

  if (error || !attestation) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <BookmarkIcon size={48} className="text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-700 mb-2">Attestation Not Found</h2>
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
        <div className="flex items-center gap-3 mb-8">
          <BookmarkIcon size={32} weight="fill" className="text-purple-600" />
          <h1 className="text-2xl font-bold">Bookmark Attestation</h1>
        </div>

        {/* Main Card */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg overflow-hidden">
          {/* Attestation Info */}
          <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm opacity-90">Attestation UID</span>
              <button
                onClick={() => navigator.clipboard.writeText(uid)}
                className="text-xs bg-white/20 hover:bg-white/30 px-3 py-1 rounded-lg transition"
              >
                Copy
              </button>
            </div>
            <p className="font-mono text-sm break-all">{uid}</p>
          </div>

          {/* Bookmark Content */}
          <div className="p-6 space-y-6">
            {/* URL */}
            <div>
              <label className="text-sm text-gray-500 dark:text-gray-400 mb-2 block">Bookmarked URL</label>
              <a
                href={attestation.data.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start justify-between gap-4 p-4 rounded-lg border-2 border-gray-200 dark:border-gray-600 hover:border-purple-400 dark:hover:border-purple-500 transition-colors"
              >
                <span className="text-blue-600 dark:text-blue-400 break-all">{attestation.data.url}</span>
                <ArrowUpRightIcon
                  size={20}
                  className="text-gray-400 group-hover:text-purple-600 transition-colors flex-shrink-0"
                />
              </a>
            </div>

            {/* Comment */}
            {attestation.data.comment && (
              <div>
                <label className="text-sm text-gray-500 dark:text-gray-400 mb-2 block">Comment</label>
                <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                  <p className="text-gray-700 dark:text-gray-300 italic">"{attestation.data.comment}"</p>
                </div>
              </div>
            )}

            {/* Tags */}
            {tags.length > 0 && (
              <div>
                <label className="text-sm text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-2">
                  <TagIcon size={16} />
                  Tags
                </label>
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-3 py-1 bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 rounded-full text-sm font-medium"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Metadata */}
            <div className="border-t dark:border-gray-700 pt-6 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400 flex items-center gap-2">
                  <UserIcon size={16} />
                  Attester
                </span>
                <span className="font-mono">{formatAddress(attestation.attester)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400 flex items-center gap-2">
                  <UserIcon size={16} />
                  Recipient
                </span>
                <span className="font-mono">{formatAddress(attestation.recipient)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400 flex items-center gap-2">
                  <CalendarIcon size={16} />
                  Created
                </span>
                <span>{formatDate(attestation.time)}</span>
              </div>
              {attestation.revoked && (
                <div className="mt-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                  <p className="text-red-600 dark:text-red-400 text-sm font-medium">
                    ⚠️ This attestation has been revoked
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="bg-gray-50 dark:bg-gray-900 p-6 flex gap-4">
            <a
              href={`https://base-sepolia.easscan.org/attestation/view/${uid}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 text-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition font-medium"
            >
              View on EAS Explorer
            </a>
            <button
              onClick={() => window.open(attestation.data.url, "_blank")}
              className="flex-1 px-4 py-2 border-2 border-purple-600 text-purple-600 dark:text-purple-400 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-900/20 transition font-medium"
            >
              Visit URL
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}