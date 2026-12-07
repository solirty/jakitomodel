import { Fragment, useEffect, useState } from "react";
import { Drawer, DrawerHeader } from "@astryxdesign/core/Drawer";
import { Markdown } from "@astryxdesign/core/Markdown";
import { Stack } from "@astryxdesign/core/Stack";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { Link } from "@astryxdesign/core/Link";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Banner } from "@astryxdesign/core/Banner";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { FolderOpenIcon } from "@heroicons/react/24/outline";
import { baseName, parentOf } from "../lib/path";
import { useT } from "../lib/i18n";

export type OpenDoc = { path: string; name: string };

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; text: string; format: "markdown" | "text" };

/** README, LICENSE i inne pliki tekstowe z paczki, w bocznym panelu nad listą. */
export function DocViewer({
  doc,
  onClose,
}: {
  doc: OpenDoc | null;
  onClose: () => void;
}) {
  const [state, setState] = useState<State>({ status: "loading" });
  const t = useT();

  useEffect(() => {
    if (!doc) return;
    let alive = true;
    setState({ status: "loading" });
    window.host
      .readDoc(doc.path)
      .then((res) => alive && setState({ status: "ready", ...res }))
      .catch(
        (err) =>
          alive &&
          setState({
            status: "error",
            message: err instanceof Error ? err.message : String(err),
          }),
      );
    return () => {
      alive = false;
    };
  }, [doc]);

  const folder = doc ? parentOf(doc.path) : null;

  return (
    <Drawer
      isOpen={doc != null}
      onOpenChange={(open) => !open && onClose()}
      label={doc ? t.docPreview(doc.name) : t.docPreviewEmpty}
      width={680}
    >
      {doc && (
        <Layout
          header={
            <DrawerHeader
              title={doc.name}
              subtitle={folder ? baseName(folder) : undefined}
              hasDivider
              onOpenChange={(open) => !open && onClose()}
              endContent={
                <IconButton
                  label={t.reveal}
                  tooltip={t.reveal}
                  icon={<Icon icon={FolderOpenIcon} />}
                  variant="ghost"
                  size="sm"
                  onClick={() => window.host.reveal(doc.path)}
                />
              }
            />
          }
          content={
            <LayoutContent>
              <Stack direction="vertical" gap={4}>
                {state.status === "loading" && (
                  <Stack direction="vertical" gap={3} aria-busy="true">
                    {Array.from({ length: 8 }, (_, i) => (
                      <Skeleton
                        key={i}
                        height={16}
                        width={i % 3 === 2 ? "60%" : "100%"}
                        index={i}
                      />
                    ))}
                  </Stack>
                )}
                {state.status === "error" && (
                  <Banner
                    status="error"
                    title={t.docError}
                    description={state.message}
                  />
                )}
                {state.status === "ready" &&
                  (state.text.trim() === "" ? (
                    <Text color="secondary">{t.docEmpty}</Text>
                  ) : state.format === "markdown" ? (
                    <Markdown
                      autolink="gfm"
                      contentWidth="100%"
                      onLinkClick={(href) => {
                        window.host.openExternal(href);
                        return false;
                      }}
                    >
                      {state.text}
                    </Markdown>
                  ) : (
                    <PlainText text={state.text} />
                  ))}
              </Stack>
            </LayoutContent>
          }
        />
      )}
    </Drawer>
  );
}

const URL_RE = /(https?:\/\/[^\s<>()"']+[^\s<>()"'.,;:!?])/g;

/** Zwykły tekst: zachowuje łamanie linii i wcięcia, a adresy WWW są klikalne. */
function PlainText({ text }: { text: string }) {
  const paragraphs = text.replace(/\r\n?/g, "\n").split(/\n{2,}/);
  return (
    <Stack direction="vertical" gap={4}>
      {paragraphs.map((para, i) => (
        <Text
          key={i}
          as="p"
          display="block"
          style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
        >
          {para.split(URL_RE).map((part, j) =>
            j % 2 === 1 ? (
              <Link
                key={j}
                href={part}
                hasUnderline
                onClick={(e: React.MouseEvent) => {
                  e.preventDefault();
                  window.host.openExternal(part);
                }}
              >
                {part}
              </Link>
            ) : (
              <Fragment key={j}>{part}</Fragment>
            ),
          )}
        </Text>
      ))}
    </Stack>
  );
}
