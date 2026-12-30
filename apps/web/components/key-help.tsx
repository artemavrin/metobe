import { ExternalLink } from "lucide-react";

/** How to get an API's key, in the words of its description, with a link to read more. Not shown when it says nothing. */
export const KeyHelp = ({
  help,
  url,
  more,
}: {
  help: string | undefined;
  url: string | undefined;
  more: string;
}) => {
  if (!(help || url)) {
    return null;
  }
  return (
    <div className="text-muted-foreground flex flex-col items-start gap-1.5 text-sm">
      {help && <p className="whitespace-pre-line">{help}</p>}
      {url && (
        <a
          className="text-foreground inline-flex items-center gap-1 underline underline-offset-4"
          href={url}
          rel="noopener noreferrer"
          target="_blank"
        >
          {more}
          <ExternalLink aria-hidden className="size-3.5" />
        </a>
      )}
    </div>
  );
};
