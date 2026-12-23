import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ReviewsSection({ packageId, packageName, onReviewAdded }) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [breakdown, setBreakdown] = useState(null);
  const [averageRating, setAverageRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [loading, setLoading] = useState(true);

  // Form State
  const [showForm, setShowForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [reviewerName, setReviewerName] = useState(user?.name || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const fetchReviews = useCallback(async () => {
    if (!packageId) return;
    setLoading(true);
    try {
      const res = await api.get(`/reviews/package/${packageId}`);
      if (res.data?.success) {
        setReviews(res.data.reviews || []);
        setBreakdown(res.data.breakdown);
        setAverageRating(res.data.averageRating || 0);
        setTotalReviews(res.data.count || 0);
      }
    } catch (err) {
      console.error('Failed to load reviews:', err);
    } finally {
      setLoading(false);
    }
  }, [packageId]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!comment.trim()) {
      setFormError('Please write your review feedback.');
      return;
    }

    setIsSubmitting(true);
    setFormError('');
    setFormSuccess('');

    try {
      const payload = {
        packageId,
        rating: Number(rating),
        title: title.trim() || 'Verified Experience',
        comment: comment.trim(),
        userName: reviewerName.trim() || user?.name || 'Verified Client',
        isVerified: true,
      };

      const res = await api.post('/reviews', payload);
      if (res.data?.success) {
        setFormSuccess('Thank you! Your verified review and rating have been posted.');
        setTitle('');
        setComment('');
        setRating(5);
        setShowForm(false);
        fetchReviews();
        if (onReviewAdded) onReviewAdded(res.data.packageStats);
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to submit review.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleHelpful = async (reviewId) => {
    try {
      const res = await api.post(`/reviews/${reviewId}/helpful`);
      if (res.data?.success) {
        setReviews((prev) =>
          prev.map((r) =>
            r._id === reviewId ? { ...r, helpfulVotes: res.data.helpfulVotes } : r
          )
        );
      }
    } catch (err) {
      console.error('Vote failed:', err);
    }
  };

  return (
    <div className="space-y-6 pt-4 border-t border-base-200">
      {/* Reviews Summary & Rating Breakdown Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 bg-base-200/40 p-5 rounded-2xl border border-base-200">
        {/* Left: Overall Score (4 Cols) */}
        <div className="md:col-span-5 flex flex-col items-center justify-center text-center p-3 border-b md:border-b-0 md:border-r border-base-200">
          <div className="text-4xl sm:text-5xl font-black text-warning flex items-baseline gap-1">
            <span>{averageRating.toFixed(1)}</span>
            <span className="text-2xl text-warning/70">★</span>
          </div>
          <div className="text-xs font-bold text-base-content/80 mt-1">
            Based on {totalReviews} {totalReviews === 1 ? 'verified review' : 'verified reviews'}
          </div>
          <span className="badge badge-success badge-sm text-white font-semibold mt-2 gap-1">
            ✓ 100% Verified Bookings
          </span>

          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="btn btn-sm btn-primary mt-4 w-full max-w-[200px]"
          >
            {showForm ? 'Cancel Review' : '✍ Write a Review'}
          </button>
        </div>

        {/* Right: Star Distribution Bars (7 Cols) */}
        <div className="md:col-span-7 flex flex-col justify-center space-y-1.5 text-xs">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = breakdown?.[star]?.count || 0;
            const percent = breakdown?.[star]?.percent || 0;

            return (
              <div key={star} className="flex items-center gap-2">
                <span className="w-8 font-bold text-right text-base-content/70">{star} ★</span>
                <div className="flex-1 bg-base-300 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-warning h-full rounded-full transition-all duration-500"
                    style={{ width: `${percent}%` }}
                  ></div>
                </div>
                <span className="w-10 text-right text-base-content/50 font-mono text-[11px]">
                  {count} ({percent}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Review Submission Form Drawer / Card */}
      {showForm && (
        <form
          onSubmit={handleSubmitReview}
          className="bg-base-100 p-5 rounded-2xl border-2 border-primary/30 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-base flex items-center gap-2">
              <span>Write a Verified Review for {packageName}</span>
            </h4>
            <span className="badge badge-sm badge-outline">Member 2: Verified Rating</span>
          </div>

          {/* Star Selector */}
          <div>
            <label className="text-xs font-bold block mb-1">Your Rating:</label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  type="button"
                  key={s}
                  onClick={() => setRating(s)}
                  className={`text-2xl transition hover:scale-125 focus:outline-none ${
                    s <= rating ? 'text-warning' : 'text-base-300'
                  }`}
                  title={`${s} Stars`}
                >
                  ★
                </button>
              ))}
              <span className="text-xs font-bold text-base-content/70 ml-2">
                {rating === 5 && 'Outstanding (5/5)'}
                {rating === 4 && 'Very Good (4/5)'}
                {rating === 3 && 'Average (3/5)'}
                {rating === 2 && 'Below Expectation (2/5)'}
                {rating === 1 && 'Poor (1/5)'}
              </span>
            </div>
          </div>

          {/* Review Title */}
          <div>
            <label className="text-xs font-bold block mb-1">Review Headline:</label>
            <input
              type="text"
              placeholder="e.g. Stunning stage, very punctual and friendly!"
              className="input input-bordered input-sm w-full text-xs"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {/* Review Comment */}
          <div>
            <label className="text-xs font-bold block mb-1">Detailed Feedback:</label>
            <textarea
              rows="3"
              placeholder="Describe your event experience, coordination, food/decor quality, or timing..."
              className="textarea textarea-bordered w-full text-xs"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              required
            ></textarea>
          </div>

          {/* Reviewer Name */}
          <div>
            <label className="text-xs font-bold block mb-1">Your Display Name:</label>
            <input
              type="text"
              placeholder="e.g. Sadia Rahman"
              className="input input-bordered input-sm w-full text-xs max-w-sm"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
            />
          </div>

          {formError && (
            <div className="alert alert-error text-xs p-2">
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="alert alert-success text-white text-xs p-2">
              <span>{formSuccess}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn btn-sm btn-ghost text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn btn-sm btn-primary text-xs"
            >
              {isSubmitting ? 'Posting...' : 'Submit Verified Review'}
            </button>
          </div>
        </form>
      )}

      {/* Review Cards List */}
      <div className="space-y-3">
        <h4 className="font-bold text-sm text-base-content/80">
          Client Feedback ({reviews.length})
        </h4>

        {loading && (
          <div className="space-y-2">
            {[1, 2].map((i) => (
              <div key={i} className="p-4 bg-base-100 rounded-xl border border-base-200 animate-pulse space-y-2">
                <div className="h-4 bg-base-300 rounded w-1/4"></div>
                <div className="h-3 bg-base-300 rounded w-3/4"></div>
              </div>
            ))}
          </div>
        )}

        {!loading && reviews.length === 0 && (
          <div className="p-6 text-center bg-base-100 rounded-xl border border-base-200 text-base-content/60 text-xs">
            No reviews posted for this package yet. Be the first to share your experience!
          </div>
        )}

        {!loading &&
          reviews.map((rev) => (
            <div
              key={rev._id}
              className="p-4 bg-base-100 rounded-xl border border-base-200 shadow-xs space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold text-xs uppercase">
                    {rev.userName ? rev.userName.charAt(0) : 'U'}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs text-base-content">{rev.userName}</span>
                      {rev.isVerified && (
                        <span className="badge badge-xs badge-success text-white font-semibold text-[9px] gap-0.5">
                          ✓ Verified
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-base-content/50">
                      {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString() : 'Recent'}
                    </span>
                  </div>
                </div>

                {/* Rating Stars */}
                <div className="flex items-center gap-1 text-warning text-xs font-bold bg-warning/10 px-2 py-0.5 rounded">
                  <span>★</span>
                  <span>{rev.rating?.toFixed(1)}</span>
                </div>
              </div>

              {rev.title && (
                <h5 className="font-bold text-xs text-base-content/90">{rev.title}</h5>
              )}

              <p className="text-xs text-base-content/75 leading-relaxed">{rev.comment}</p>

              {/* Helpful Votes Footer */}
              <div className="pt-2 flex items-center justify-between text-[11px] text-base-content/50 border-t border-base-200">
                <span>Verified Event Reservation</span>
                <button
                  type="button"
                  onClick={() => handleHelpful(rev._id)}
                  className="btn btn-ghost btn-xs text-[11px] gap-1 hover:text-primary"
                >
                  👍 Helpful ({rev.helpfulVotes || 0})
                </button>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
