import { useEffect, useRef, useState } from "react";
import { useAuth } from "../firebase/authContext";
import {
  emptyDesignWorkspace,
  getDesignWorkspace,
  updateDesignWorkspace,
  type DesignAction,
} from "../firebase/designService";
import { userFacingError } from "../utils/userFacingError";
export function useDesignWorkspace() {
  const { user } = useAuth(),
    [state, setState] = useState(emptyDesignWorkspace),
    [loading, setLoading] = useState(true),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    uidRef = useRef(user?.uid),
    busy = useRef(false);
  useEffect(() => {
    let active = true;
    uidRef.current = user?.uid;
    busy.current = false;
    setPending(false);
    setState(emptyDesignWorkspace());
    setLoading(true);
    setError("");
    if (!user) {
      setLoading(false);
      return;
    }
    getDesignWorkspace(user.uid)
      .then((value) => {
        if (active) setState(value);
      })
      .catch((cause) => {
        if (active)
          setError(
            userFacingError(
              cause,
              "Design progress could not load. Reconnect before saving changes.",
            ),
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.uid]);
  async function update(action: DesignAction) {
    if (!user) {
      setError("Sign in to save designs and progress.");
      return;
    }
    if (busy.current || loading) return;
    const uid = user.uid;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const next = await updateDesignWorkspace(uid, action);
      if (uidRef.current === uid) setState(next);
    } catch (cause) {
      if (uidRef.current === uid)
        setError(
          userFacingError(
            cause,
            "This design change could not be saved. Your previous saved state remains active.",
          ),
        );
    } finally {
      if (uidRef.current === uid) {
        busy.current = false;
        setPending(false);
      }
    }
  }
  return { state, loading, pending, error, update, user };
}
