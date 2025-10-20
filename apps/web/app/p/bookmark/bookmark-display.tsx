"use client";
import sdk from "@farcaster/minikit-react-sdk";
import { ArrowUpRightIcon, BookmarkIcon, TagIcon } from "@phosphor-icons/react";
import DarkModeButton from "@yo-box/extension/components/DarkModeButton";
import { useEffect } from "react";

type BookmarkDisplayProps = {
  url: string;
  comment?: string;
  tags?: string;
};

export default function BookmarkDisplay({ url, comment, tags }: BookmarkDisplayProps) {
  useEffect(() => {
    // Signal to Farcaster that the Mini App is ready
    if (typeof window !== "undefined" && sdk && sdk.actions) {
      sdk.actions.ready();
    }
  }, []);

  const tagList = tags?.split(",").map(tag => tag.trim()).filter(Boolean) || [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50 dark:from-gray-900 dark:to-gray-800">
      <DarkModeButton />

      <div className="container mx-auto max-w-2xl px-4 py-8">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mb-2 inline-flex items-center gap-2 font-bold text-4xl">
            <BookmarkIcon size={40} weight="fill" className="text-purple-600" />
            <span>[yo!]</span>
          </div>
          <p className="text-gray-600 dark:text-gray-400">Bookmarked</p>
        </div>

        {/* Main Card */}
        <div className="overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-gray-800">
          {/* Comment Section */}
          {comment && (
            <div className="border-gray-200 border-b p-6 dark:border-gray-700">
              <p className="text-gray-700 text-lg italic dark:text-gray-300">
                "{comment}"
              </p>
            </div>
          )}

          {/* URL Section */}
          <div className="p-6">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start justify-between gap-4 rounded-lg border-2 border-gray-200 p-4 transition-colors hover:border-purple-400 dark:border-gray-600 dark:hover:border-purple-500"
            >
              <div className="min-w-0 flex-1">
                <p className="mb-1 text-gray-500 text-sm dark:text-gray-400">Original URL</p>
                <p className="break-all font-medium text-base text-gray-900 dark:text-gray-100">
                  {url}
                </p>
              </div>
              <ArrowUpRightIcon
                size={24}
                className="mt-1 flex-shrink-0 text-gray-400 transition-colors group-hover:text-purple-600"
              />
            </a>
          </div>

          {/* Tags Section */}
          {tagList.length > 0 && (
            <div className="px-6 pb-6">
              <div className="mb-3 flex items-center gap-2">
                <TagIcon size={20} className="text-gray-500" />
                <span className="text-gray-500 text-sm dark:text-gray-400">Tags</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {tagList.map((tag, index) => (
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
        </div>

        {/* Actions */}
        <div className="mt-8 flex justify-center gap-4">
          <a
            href={`https://yo.box/p/${sdk?.context?.user?.fid || "bookmarks"}`}
            className="rounded-lg bg-purple-600 px-6 py-3 font-medium text-white transition-colors hover:bg-purple-700"
          >
            View All Bookmarks
          </a>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border-2 border-purple-600 px-6 py-3 font-medium text-purple-600 transition-colors hover:bg-purple-50 dark:text-purple-400 dark:hover:bg-purple-900/20"
          >
            Visit URL
          </a>
        </div>
      </div>
    </div>
  );
}