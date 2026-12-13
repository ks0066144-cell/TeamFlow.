import { useEffect } from "react";

const useDocumentTitle = (title) => {
  useEffect(() => {
    document.title = title ? `${title} · TeamFlow` : "TeamFlow";
  }, [title]);
};

export default useDocumentTitle;
