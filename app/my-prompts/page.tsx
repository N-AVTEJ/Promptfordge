import { Metadata } from "next";
import { LibraryView } from "@/components/library/library-view";

export const metadata: Metadata = {
  title: "My Prompts | PromptForge",
  description: "Prompts you saved. Compare versions or restore an older one.",
};

export default function MyPromptsPage() {
  return (
    <div className="mx-auto min-h-screen max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <LibraryView />
    </div>
  );
}
