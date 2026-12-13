import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, MessageSquare, SendHorizonal } from "lucide-react";

import Avatar from "../Avatar.jsx";
import EmptyState from "../EmptyState.jsx";
import Spinner from "../Spinner.jsx";
import { createComment, deleteComment, getComments, updateComment } from "../../api/comments.js";
import { useAuth } from "../../context/auth-context.js";
import { getApiError } from "../../utils/errors.js";
import { formatFullDate, formatRelativeTime } from "../../utils/format.js";

const PAGE_LIMIT = 20;
const MAX_LENGTH = 2000;

const getId = (value) => value?.id ?? value?._id ?? value;

function CommentsSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      {[0, 1, 2].map((item) => (
        <div className="comment-row comment-row--skeleton" key={item} aria-hidden="true">
          <span className="skeleton skeleton--avatar skeleton--avatar-lg" />
          <div className="skeleton-stack">
            <span className="skeleton skeleton--card-line" />
            <span className="skeleton skeleton--card-line" />
            <span className="skeleton skeleton--card-line skeleton--card-line-short" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function TaskComments({ taskId, onCountChange, onActivityChange }) {
  const { user } = useAuth();
  const currentUserId = user?.id ?? user?._id;

  const [comments, setComments] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editBody, setEditBody] = useState("");
  const [editError, setEditError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const reportCount = useCallback(
    (total) => {
      if (typeof total === "number") {
        onCountChange?.(total);
      }
    },
    [onCountChange],
  );

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const result = await getComments(taskId, { page: 1, limit: PAGE_LIMIT });
        if (!cancelled) {
          setComments(result.comments);
          setPagination(result.pagination);
          setError("");
          reportCount(result.pagination?.total);
        }
      } catch (requestError) {
        if (!cancelled) {
          const apiError = getApiError(requestError, "We couldn’t load comments for this task.");
          if (apiError.status !== 401) {
            setError(apiError.message);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [reloadToken, reportCount, taskId]);

  const handleLoadMore = async () => {
    if (!pagination || loadingMore) {
      return;
    }

    setLoadingMore(true);

    try {
      const result = await getComments(taskId, {
        page: pagination.page + 1,
        limit: PAGE_LIMIT,
      });
      setComments((current) => [...current, ...result.comments]);
      setPagination(result.pagination);
    } catch (requestError) {
      setError(getApiError(requestError, "We couldn’t load more comments.").message);
    } finally {
      setLoadingMore(false);
    }
  };

  const validateBody = (value) => {
    const trimmed = value.trim();
    if (trimmed.length < 1) {
      return "Write a comment before posting.";
    }
    if (trimmed.length > MAX_LENGTH) {
      return `Comment cannot exceed ${MAX_LENGTH} characters.`;
    }
    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const validationError = validateBody(draft);
    setDraftError(validationError);
    if (validationError) {
      return;
    }

    setSubmitting(true);

    try {
      const comment = await createComment(taskId, draft.trim());
      setComments((current) => [...current, comment]);
      setDraft("");
      setDraftError("");
      setPagination((current) =>
        current ? { ...current, total: current.total + 1 } : current,
      );
      reportCount((pagination?.total ?? comments.length) + 1);
      onActivityChange?.();
    } catch (requestError) {
      setDraftError(getApiError(requestError, "We couldn’t post your comment.").message);
    } finally {
      setSubmitting(false);
    }
  };

  const startEditing = (comment) => {
    setEditingId(comment.id ?? comment._id);
    setEditBody(comment.body);
    setEditError("");
    setConfirmDeleteId(null);
  };

  const handleSaveEdit = async (comment) => {
    const commentId = comment.id ?? comment._id;
    const validationError = validateBody(editBody);
    setEditError(validationError);
    if (validationError) {
      return;
    }

    setBusyId(commentId);

    try {
      const updated = await updateComment(commentId, editBody.trim());
      setComments((current) =>
        current.map((item) => ((item.id ?? item._id) === commentId ? updated : item)),
      );
      setEditingId(null);
      setEditBody("");
      onActivityChange?.();
    } catch (requestError) {
      setEditError(getApiError(requestError, "We couldn’t update your comment.").message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (comment) => {
    const commentId = comment.id ?? comment._id;
    setBusyId(commentId);

    try {
      await deleteComment(commentId);
      setComments((current) =>
        current.filter((item) => (item.id ?? item._id) !== commentId),
      );
      setPagination((current) =>
        current ? { ...current, total: Math.max(0, current.total - 1) } : current,
      );
      reportCount(Math.max(0, (pagination?.total ?? comments.length) - 1));
      setConfirmDeleteId(null);
      onActivityChange?.();
    } catch (requestError) {
      setError(getApiError(requestError, "We couldn’t delete this comment.").message);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const hasMore = pagination && pagination.page < pagination.pages;

  return (
    <section className="panel task-comments-panel" aria-labelledby="task-comments-heading">
      <div className="panel-header">
        <div>
          <h2 id="task-comments-heading">
            Comments{" "}
            <span className="panel-total">
              {pagination ? pagination.total : comments.length}
            </span>
          </h2>
          <p>Discuss this task with your team.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          <AlertTriangle size={17} />
          <span>{error}</span>
          <button
            type="button"
            className="alert-action"
            onClick={() => setReloadToken((token) => token + 1)}
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <CommentsSkeleton />
      ) : comments.length === 0 && !error ? (
        <EmptyState
          icon={MessageSquare}
          title="No comments yet"
          description="Be the first to add context, an update, or a question."
          compact
        />
      ) : (
        <>
          <ul className="comment-list">
            {comments.map((comment) => {
              const commentId = comment.id ?? comment._id;
              const isAuthor = getId(comment.author) === currentUserId;
              const isEditing = editingId === commentId;
              const isBusy = busyId === commentId;
              const isConfirmingDelete = confirmDeleteId === commentId;

              return (
                <li className="comment-row" key={commentId}>
                  <Avatar user={comment.author} size="md" />
                  <div className="comment-main">
                    <div className="comment-head">
                      <span className="comment-author">
                        {comment.author?.name ?? "Unknown user"}
                        {isAuthor && <span className="member-you">You</span>}
                      </span>
                      <time
                        className="comment-time"
                        dateTime={comment.createdAt}
                        title={formatFullDate(comment.createdAt)}
                      >
                        {formatRelativeTime(comment.createdAt)}
                      </time>
                      {(comment.isEdited || comment.editedAt) && (
                        <span className="comment-edited">Edited</span>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="comment-edit">
                        <textarea
                          className="field-input field-textarea"
                          value={editBody}
                          onChange={(event) => setEditBody(event.target.value)}
                          maxLength={MAX_LENGTH}
                          rows={3}
                          aria-label="Edit comment"
                          disabled={isBusy}
                        />
                        <div className="comment-edit-foot">
                          <span className="comment-hint">
                            {editError || `${editBody.length}/${MAX_LENGTH}`}
                          </span>
                          <span className="comment-actions">
                            <button
                              type="button"
                              className="btn btn-secondary btn-small"
                              onClick={() => setEditingId(null)}
                              disabled={isBusy}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-small"
                              onClick={() => handleSaveEdit(comment)}
                              disabled={isBusy}
                            >
                              {isBusy && <Spinner size={14} />}
                              Save
                            </button>
                          </span>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="comment-body">{comment.body}</p>

                        {(comment.canEdit || comment.canDelete) && (
                          <div className="comment-actions">
                            {comment.canEdit && !isConfirmingDelete && (
                              <button
                                type="button"
                                className="comment-action"
                                onClick={() => startEditing(comment)}
                              >
                                Edit
                              </button>
                            )}
                            {comment.canDelete && !isConfirmingDelete && (
                              <button
                                type="button"
                                className="comment-action comment-action--danger"
                                onClick={() => setConfirmDeleteId(commentId)}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        )}

                        {isConfirmingDelete && (
                          <div className="comment-confirm" role="alert">
                            <span>Delete this comment?</span>
                            <span className="comment-actions">
                              <button
                                type="button"
                                className="btn btn-secondary btn-small"
                                onClick={() => setConfirmDeleteId(null)}
                                disabled={isBusy}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-small"
                                onClick={() => handleDelete(comment)}
                                disabled={isBusy}
                              >
                                {isBusy && <Spinner size={14} />}
                                Delete
                              </button>
                            </span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {hasMore && (
            <button
              type="button"
              className="btn btn-secondary comment-load-more"
              onClick={handleLoadMore}
              disabled={loadingMore}
            >
              {loadingMore && <Spinner size={15} />}
              Load more comments
            </button>
          )}
        </>
      )}

      <form className="comment-form" onSubmit={handleSubmit} noValidate>
        <Avatar user={user} size="md" />
        <div className="comment-form-main">
          <label className="sr-only" htmlFor="task-comment-body">
            Add a comment
          </label>
          <textarea
            id="task-comment-body"
            className={`field-input field-textarea ${draftError ? "has-error" : ""}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Add a comment…"
            rows={3}
            maxLength={MAX_LENGTH}
            aria-invalid={draftError ? "true" : undefined}
            disabled={submitting}
          />
          <div className="comment-form-foot">
            <span className={draftError ? "field-error-inline" : "comment-hint"}>
              {draftError || `${draft.length}/${MAX_LENGTH} characters`}
            </span>
            <button
              type="submit"
              className="btn btn-primary btn-small"
              disabled={submitting || !draft.trim()}
            >
              {submitting ? <Spinner size={15} /> : <SendHorizonal size={15} />}
              Comment
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
