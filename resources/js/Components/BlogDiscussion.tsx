'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { Link, useForm, usePage } from '@inertiajs/react'
import { Button } from '@/Components/ui/button'
import { Textarea } from '@/Components/ui/textarea'
import { cn } from '@/lib/utils'
import SponsorTag from '@/Components/SponsorTag'
import UserAvatar from '@/Components/UserAvatar'
import { LogIn, MessageSquare, Reply, Send } from 'lucide-react'

type BlogCommentUser = {
  name: string
  avatarUrl?: string | null
  profile?: string
  sponsor?: boolean
}

type BlogCommentNode = {
  id: number
  content: string
  createdAtIso: string
  createdAtHuman: string
  parentId: number | null
  user: BlogCommentUser | null
  children: BlogCommentNode[]
}

interface BlogDiscussionProps {
  slug: string
  title: string
  commentCount: number
  comments: BlogCommentNode[]
}

type InertiaAuthProps = {
  auth?: {
    user?: BlogCommentUser | null
  }
}

function CommentItem({
  comment,
  depth = 0,
  onReply,
}: {
  comment: BlogCommentNode
  depth?: number
  onReply: (comment: BlogCommentNode) => void
}) {
  const authorName = comment.user?.name ?? 'Anonymous'

  return (
    <article
      className={cn(
        'rounded-[1.5rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm',
        depth > 0 && 'ml-4 border-l-4 border-l-slate-200',
      )}
    >
      <div className="flex items-start gap-3">
        <UserAvatar name={authorName} url={comment.user?.avatarUrl} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                {comment.user?.profile ? (
                  <Link href={`/u/${comment.user.profile}`} className="hover:underline">
                    {authorName}
                  </Link>
                ) : (
                  authorName
                )}
                {comment.user?.sponsor && <SponsorTag />}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{comment.createdAtHuman}</p>
            </div>

            <button
              type="button"
              onClick={() => onReply(comment)}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-900 dark:hover:text-white"
            >
              <Reply className="h-3.5 w-3.5" />
              Reply
            </button>
          </div>

          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-700 dark:text-slate-200">
            {comment.content}
          </p>
        </div>
      </div>

      {comment.children.length > 0 ? (
        <div className="mt-4 space-y-4">
          {comment.children.map((child) => (
            <CommentItem key={child.id} comment={child} depth={depth + 1} onReply={onReply} />
          ))}
        </div>
      ) : null}
    </article>
  )
}

export function BlogDiscussion({ slug, title, commentCount, comments }: BlogDiscussionProps) {
  const { auth } = usePage().props as InertiaAuthProps
  const [replyTarget, setReplyTarget] = useState<BlogCommentNode | null>(null)
  const { data, setData, post, processing, errors, reset } = useForm<{
    content: string
    parent_id: number | null
  }>({
    content: '',
    parent_id: null,
  })

  const submitUrl = `/blog/${slug}/comments`
  const loginHref = `/login?redirect=${encodeURIComponent(`/blog/${slug}`)}`
  const isAuthenticated = Boolean(auth?.user)

  const commentHeading = useMemo(() => {
    if (commentCount === 1) {
      return '1 comment'
    }

    return `${commentCount} comments`
  }, [commentCount])

  const submitComment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    post(submitUrl, {
      preserveScroll: true,
      onSuccess: () => {
        reset('content', 'parent_id')
        setReplyTarget(null)
      },
    })
  }

  const handleReply = (comment: BlogCommentNode) => {
    setReplyTarget(comment)
    setData('parent_id', comment.id)
  }

  return (
    <section
      id="discussion"
      className="overflow-hidden rounded-[2rem] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm"
    >
      <div className="border-b border-slate-200 dark:border-slate-800 bg-[linear-gradient(180deg,rgba(248,250,252,0.92),rgba(255,255,255,1))] px-6 py-6 md:px-8 md:py-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">
              On this post
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">Comments</h2>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600 dark:text-slate-300">
              A reply stays under the note it answers.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 shadow-sm">
            <MessageSquare className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            {commentHeading}
          </div>
        </div>
      </div>

      <div className="grid gap-8 p-6 md:p-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]">
        <div className="space-y-4">
          {comments.length > 0 ? (
            comments.map((comment) => <CommentItem key={comment.id} comment={comment} onReply={handleReply} />)
          ) : (
            <div className="rounded-[1.5rem] border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-6 text-sm leading-7 text-slate-600 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-white">No comments yet.</p>
              <p className="mt-2">If you have a note on {title}, sign in and leave it.</p>
            </div>
          )}
        </div>

        <aside className="rounded-[1.5rem] border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 shadow-sm lg:sticky lg:top-24 lg:self-start">
          {isAuthenticated ? (
            <form onSubmit={submitComment} className="space-y-4">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Write a comment</p>
                <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  Signed in as <span className="font-medium text-slate-900 dark:text-white">{auth?.user?.name}</span>.
                </p>
              </div>

              {replyTarget ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-sm text-slate-900 dark:text-white">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">Replying to {replyTarget.user?.name ?? 'a comment'}</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Clear this to comment on the post instead.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTarget(null)
                        setData('parent_id', null)
                      }}
                      className="text-xs font-medium text-slate-700 dark:text-slate-200 underline decoration-slate-300 underline-offset-2"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              ) : null}

              <div>
                <Textarea
                  value={data.content}
                  onChange={(event) => setData('content', event.target.value)}
                  placeholder="Write the note."
                  className="min-h-[200px] resize-y bg-white dark:bg-slate-900"
                />
                {errors.content ? <p className="mt-2 text-sm text-red-600">{errors.content}</p> : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs leading-6 text-slate-500 dark:text-slate-400">
                  Comments stay on the account you signed in with. Keep it on the post.
                </p>

                <Button
                  type="submit"
                  disabled={processing || data.content.trim().length === 0}
                  className="gap-2 rounded-full px-5 bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  <Send className="h-4 w-4" />
                  Post comment
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Log in or sign up to comment</p>
                <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-300">
                  Anyone can read the discussion. Commenting needs a free account.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  href={loginHref}
                  className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  <LogIn className="h-4 w-4" />
                  Log in
                </Link>
                <Link
                  href={loginHref}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors hover:border-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  Sign up
                </Link>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs leading-6 text-slate-500 dark:text-slate-400">
                Log in, then come back to this post.
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  )
}
