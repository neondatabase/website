'use client';

import { useCallback, useMemo, useRef, useState } from 'react';

import {
  buildAllLiveSnippets,
  buildBodyFromState,
  buildInitialPlaygroundState,
  buildResolvedRequest,
  validatePlaygroundInputs,
} from 'utils/api-ref-playground.mjs';

const MAX_HISTORY_ITEMS = 10;

function serializeSet(set) {
  return [...set].sort().join('\0');
}

function statesMatch(a, b) {
  if (serializeSet(a.paramIncluded) !== serializeSet(b.paramIncluded)) return false;
  if (serializeSet(a.bodyIncluded) !== serializeSet(b.bodyIncluded)) return false;

  const aParamKeys = Object.keys(a.paramValues);
  const bParamKeys = Object.keys(b.paramValues);
  if (aParamKeys.length !== bParamKeys.length) return false;
  for (const key of aParamKeys) {
    if (a.paramValues[key] !== b.paramValues[key]) return false;
  }

  const aBodyKeys = Object.keys(a.bodyEdits);
  const bBodyKeys = Object.keys(b.bodyEdits);
  if (aBodyKeys.length !== bBodyKeys.length) return false;
  for (const key of aBodyKeys) {
    if (a.bodyEdits[key] !== b.bodyEdits[key]) return false;
  }

  return true;
}

export function usePlaygroundState(operation, bodyTree) {
  const initialRef = useRef(null);
  const operationKey = `${operation?.operationId ?? ''}:${operation?.method ?? ''}:${operation?.path ?? ''}`;
  const prevKeyRef = useRef(operationKey);

  if (!initialRef.current || prevKeyRef.current !== operationKey) {
    initialRef.current = buildInitialPlaygroundState(operation, bodyTree);
    prevKeyRef.current = operationKey;
  }

  const [mode, setMode] = useState('docs');
  const [paramValues, setParamValues] = useState(() => ({ ...initialRef.current.paramValues }));
  const [paramIncluded, setParamIncluded] = useState(
    () => new Set(initialRef.current.paramIncluded)
  );
  const [bodyEdits, setBodyEdits] = useState(() => ({ ...initialRef.current.bodyEdits }));
  const [bodyIncluded, setBodyIncluded] = useState(() => new Set(initialRef.current.bodyIncluded));
  const [apiKey, setApiKey] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);
  const [activeResponse, setActiveResponse] = useState(null);
  const [history, setHistory] = useState([]);
  const [showValidation, setShowValidation] = useState(false);

  const setParamValue = useCallback((name, value, autoInclude = true) => {
    setParamValues((prev) => ({ ...prev, [name]: value }));
    if (autoInclude) {
      setParamIncluded((prev) => {
        if (prev.has(name)) return prev;
        const next = new Set(prev);
        next.add(name);
        return next;
      });
    }
  }, []);

  const toggleParamIncluded = useCallback((name, included) => {
    setParamIncluded((prev) => {
      const next = new Set(prev);
      if (included) next.add(name);
      else next.delete(name);
      return next;
    });
  }, []);

  const setBodyFieldValue = useCallback((path, value, autoInclude = true) => {
    setBodyEdits((prev) => ({ ...prev, [path]: value }));
    if (autoInclude) {
      setBodyIncluded((prev) => {
        if (prev.has(path)) return prev;
        const next = new Set(prev);
        next.add(path);
        return next;
      });
    }
  }, []);

  const toggleBodyFieldIncluded = useCallback((path, included) => {
    setBodyIncluded((prev) => {
      const next = new Set(prev);
      if (included) next.add(path);
      else next.delete(path);
      return next;
    });
  }, []);

  const resetToExample = useCallback(() => {
    const fresh = buildInitialPlaygroundState(operation, bodyTree);
    initialRef.current = fresh;
    setParamValues({ ...fresh.paramValues });
    setParamIncluded(new Set(fresh.paramIncluded));
    setBodyEdits({ ...fresh.bodyEdits });
    setBodyIncluded(new Set(fresh.bodyIncluded));
    setShowValidation(false);
  }, [operation, bodyTree]);

  const bodyJson = useMemo(
    () => buildBodyFromState(bodyTree, bodyEdits, bodyIncluded),
    [bodyTree, bodyEdits, bodyIncluded]
  );

  const validationErrors = useMemo(
    () =>
      validatePlaygroundInputs(operation, bodyTree, {
        paramValues,
        paramIncluded,
        bodyEdits,
        bodyIncluded,
      }),
    [operation, bodyTree, paramValues, paramIncluded, bodyEdits, bodyIncluded]
  );

  const liveSnippets = useMemo(
    () => buildAllLiveSnippets(operation, paramValues, paramIncluded, bodyJson),
    [operation, paramValues, paramIncluded, bodyJson]
  );

  const isDirty = useMemo(
    () => !statesMatch({ paramValues, paramIncluded, bodyEdits, bodyIncluded }, initialRef.current),
    [paramValues, paramIncluded, bodyEdits, bodyIncluded]
  );

  const executeRequest = useCallback(async () => {
    setShowValidation(true);

    const currentErrors = validatePlaygroundInputs(operation, bodyTree, {
      paramValues,
      paramIncluded,
      bodyEdits,
      bodyIncluded,
    });
    if (Object.keys(currentErrors).length > 0) {
      return { ok: false, reason: 'validation' };
    }

    const request = buildResolvedRequest(operation, paramValues, paramIncluded, bodyJson, apiKey);
    if (request.missingPathParams.length > 0) {
      return { ok: false, reason: 'missing-path-params' };
    }

    setIsExecuting(true);
    const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

    try {
      const response = await fetch(request.url, {
        method: request.method,
        headers: request.headers,
        body: request.body,
      });

      const finishedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const durationMs = Math.max(1, Math.round(finishedAt - startedAt));
      const rawText = await response.text();

      let parsedBody = rawText;
      let isJson = false;
      if (rawText) {
        try {
          parsedBody = JSON.parse(rawText);
          isJson = true;
        } catch {
          parsedBody = rawText;
        }
      }

      const responseHeaders = {};
      for (const headerName of ['content-type', 'x-request-id', 'cf-ray', 'retry-after']) {
        const val = response.headers?.get?.(headerName);
        if (val) responseHeaders[headerName] = val;
      }

      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        method: request.method,
        url: request.url,
        status: response.status,
        statusText: response.statusText || '',
        ok: response.ok,
        durationMs,
        headers: responseHeaders,
        body: parsedBody,
        isJson,
        curl: liveSnippets.curl,
      };

      setActiveResponse(entry);
      setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY_ITEMS));
      return { ok: true, entry };
    } catch (err) {
      const finishedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const durationMs = Math.max(1, Math.round(finishedAt - startedAt));
      const message = err instanceof Error ? err.message : 'Network request failed';

      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        method: request.method,
        url: request.url,
        status: 0,
        statusText: 'Network / CORS Error',
        ok: false,
        durationMs,
        headers: {},
        body: null,
        isJson: false,
        networkError: message,
        curl: liveSnippets.curl,
      };

      setActiveResponse(entry);
      setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY_ITEMS));
      return { ok: false, reason: 'network', entry };
    } finally {
      setIsExecuting(false);
    }
  }, [
    operation,
    bodyTree,
    paramValues,
    paramIncluded,
    bodyEdits,
    bodyIncluded,
    bodyJson,
    apiKey,
    liveSnippets.curl,
  ]);

  const clearHistory = useCallback(() => {
    setHistory([]);
    setActiveResponse(null);
  }, []);

  return {
    mode,
    setMode,
    paramValues,
    paramIncluded,
    bodyEdits,
    bodyIncluded,
    bodyJson,
    apiKey,
    setApiKey,
    validationErrors,
    showValidation,
    liveSnippets,
    isDirty,
    isExecuting,
    activeResponse,
    setActiveResponse,
    history,
    setParamValue,
    toggleParamIncluded,
    setBodyFieldValue,
    toggleBodyFieldIncluded,
    resetToExample,
    executeRequest,
    clearHistory,
  };
}
