// supabaseClient.js
// npm install @supabase/supabase-js
//
// Env vars (Vite): VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
// Env vars (Next.js): NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/* ------------------------------------------------------------------
   Fetch a document and its revision history
------------------------------------------------------------------- */
export async function getDocument(documentId) {
  const { data: document, error: docError } = await supabase
    .from("documents")
    .select("*")
    .eq("id", documentId)
    .single();
  if (docError) throw docError;

  const { data: revisions, error: revError } = await supabase
    .from("revisions")
    .select("*")
    .eq("document_id", documentId)
    .order("created_at", { ascending: true });
  if (revError) throw revError;

  return { document, revisions };
}

/* ------------------------------------------------------------------
   Create a new document — this is what kicks off the LangGraph run
   on the backend (call your FastAPI endpoint right after this insert,
   passing the returned document id).
------------------------------------------------------------------- */
export async function createDocument({ userId, title, prompt }) {
  const { data, error } = await supabase
    .from("documents")
    .insert({ user_id: userId, title, prompt })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/* ------------------------------------------------------------------
   Human-in-the-loop decision — called from the Approve / Request
   Changes buttons in the UI.
------------------------------------------------------------------- */
export async function submitHumanDecision(documentId, decision, note = "") {
  const nextStatus = decision === "approved" ? "approved" : "revising";

  const { error: updateError } = await supabase
    .from("documents")
    .update({ status: nextStatus })
    .eq("id", documentId);
  if (updateError) throw updateError;

  const { error: revisionError } = await supabase.from("revisions").insert({
    document_id: documentId,
    stage: "human",
    note: note || (decision === "approved" ? "Approved as final." : "Requested changes."),
  });
  if (revisionError) throw revisionError;
}

/* ------------------------------------------------------------------
   Realtime subscription hook — use inside a React component:
   const { document, revisions } = useDocumentSubscription(documentId);
------------------------------------------------------------------- */
import { useEffect, useState } from "react";

export function useDocumentSubscription(documentId) {
  const [document, setDocument] = useState(null);
  const [revisions, setRevisions] = useState([]);

  useEffect(() => {
    if (!documentId) return;
    let cancelled = false;

    getDocument(documentId).then(({ document, revisions }) => {
      if (!cancelled) {
        setDocument(document);
        setRevisions(revisions);
      }
    });

    const channel = supabase
      .channel(`document-${documentId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "documents", filter: `id=eq.${documentId}` },
        (payload) => setDocument(payload.new)
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "revisions", filter: `document_id=eq.${documentId}` },
        (payload) => setRevisions((prev) => [...prev, payload.new])
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [documentId]);

  return { document, revisions };
}
