import { EnglishOnly } from "@/components/EnglishOnly";

/** No Kannada copy for this section yet (D-045): mark it English in Kannada mode. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <EnglishOnly>{children}</EnglishOnly>;
}
