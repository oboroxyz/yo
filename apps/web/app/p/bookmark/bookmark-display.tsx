"use client";
import DarkModeButton from "@yo-box/libs/components/DarkModeButton";
import { ArrowUpRightIcon, BookmarkIcon, TagIcon } from "@phosphor-icons/react";
import { useEffect } from "react";
import sdk from "@farcaster/minikit-react-sdk";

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
          <div className="inline-flex items-center gap-2 text-4xl font-bold mb-2">
            <BookmarkIcon size={40} weight="fill" className="text-purple-600" />
            <span>[yo!]</span>
          </div>
          <p className="text-gray-600 dark:text-gray-400">Bookmarked</p>
        </div>

        {/* Main Card */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden">
          {/* Comment Section */}
          {comment && (
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <p className="text-lg italic text-gray-700 dark:text-gray-300">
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
              className="group flex items-start justify-between gap-4 p-4 rounded-lg border-2 border-gray-200 dark:border-gray-600 hover:border-purple-400 dark:hover:border-purple-500 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Original URL</p>
                <p className="text-base font-medium text-gray-900 dark:text-gray-100 break-all">
                  {url}
                </p>
              </div>
              <ArrowUpRightIcon
                size={24}
                className="text-gray-400 group-hover:text-purple-600 transition-colors flex-shrink-0 mt-1"
              />
            </a>
          </div>

          {/* Tags Section */}
          {tagList.length > 0 && (
            <div className="px-6 pb-6">
              <div className="flex items-center gap-2 mb-3">
                <TagIcon size={20} className="text-gray-500" />
                <span className="text-sm text-gray-500 dark:text-gray-400">Tags</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {tagList.map((tag, index) => (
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
        </div>

        {/* Actions */}
        <div className="mt-8 flex justify-center gap-4">
          <a
            href={`https://yo.box/p/${sdk?.context?.user?.fid || "bookmarks"}`}
            className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium"
          >
            View All Bookmarks
          </a>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 border-2 border-purple-600 text-purple-600 dark:text-purple-400 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-colors font-medium"
          >
            Visit URL
          </a>
        </div>
      </div>
    </div>
  );
}