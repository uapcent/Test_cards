import { useRef, useState } from "react";
import { parseDocument } from "yaml";
import { themeText } from "./registerYaml.js";
import { OUTPUT } from "./useYamlDoc.js";

// The theme files (data/marvel.yaml and the rest) held in memory for editing, each opened
// the first time something asks for it. Like useYamlDoc they are Documents, so a file
// comes back out with its layout intact, and only the files that were changed are offered
// as downloads.
//
//   data(key)        a theme file as plain data: the list of characters
//   change(key, fn)  runs `fn(doc)` on that file's Document and re-renders
//   dirtyKeys        the themes whose file differs from what was loaded
//   text(key)        the file as it would be written
//   reset()          every file back to what was loaded
export function useThemeFiles() {
  const files = useRef(new Map());
  const [, setVersion] = useState(0);

  const open = key => {
    if (!files.current.has(key)) {
      const doc = parseDocument(themeText(key));
      files.current.set(key, { doc, baseline: doc.toString(OUTPUT) });
    }
    return files.current.get(key);
  };

  return {
    data: key => open(key).doc.toJS() ?? [],
    change(key, edit) {
      edit(open(key).doc);
      setVersion(value => value + 1);
    },
    dirtyKeys: [...files.current].filter(([, file]) => file.doc.toString(OUTPUT) !== file.baseline).map(([key]) => key),
    text: key => open(key).doc.toString(OUTPUT),
    reset() {
      files.current = new Map();
      setVersion(value => value + 1);
    }
  };
}
