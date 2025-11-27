import React, { useEffect, useState } from 'react';
import { Review } from '../types';
import { Star, TrendingUp, TrendingDown, Minus, ThumbsUp, ThumbsDown } from 'lucide-react';

interface ReviewsPanelProps {
  reviews: Review[];
}

const ReviewsPanel: React.FC<ReviewsPanelProps> = ({ reviews: initialReviews }) => {
  const [reviews, setReviews] = useState<Review[]>(initialReviews);

  const averageRating = (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1);

  return (
    <div className="flex flex-col h-full gap-6">
       {/* Stats Cards */}
       <div className="grid grid-cols-3 gap-6">
           <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-center items-center">
               <div className="text-4xl font-bold text-slate-800 mb-1">{averageRating}</div>
               <div className="flex text-amber-400 gap-1 mb-2">
                  {[1,2,3,4,5].map(star => (
                      <Star key={star} className={`w-4 h-4 ${star <= parseFloat(averageRating) ? 'fill-current' : 'text-slate-200'}`} />
                  ))}
               </div>
               <div className="text-xs text-slate-500 uppercase tracking-wide">Note Moyenne</div>
           </div>
           
           <div className="bg-gradient-to-br from-emerald-500 to-teal-600 p-6 rounded-2xl shadow-lg shadow-emerald-200 text-white flex flex-col justify-between">
                <div>
                   <div className="text-emerald-100 text-sm font-medium mb-1">Score de Sentiment</div>
                   <div className="text-3xl font-bold">Positif</div>
                </div>
                <div className="flex items-center gap-2 text-sm text-emerald-100 bg-white/10 w-fit px-3 py-1 rounded-full">
                    <TrendingUp className="w-4 h-4" />
                    <span>+12% cette semaine</span>
                </div>
           </div>

           <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-center">
                <h3 className="font-bold text-slate-700 mb-4">Analyse des Avis</h3>
                <div className="space-y-3">
                    <div className="flex items-center gap-3 text-sm">
                        <span className="w-16 text-slate-500">Positif</span>
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-500 w-[70%]"></div>
                        </div>
                        <span className="font-medium text-slate-700">70%</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm">
                        <span className="w-16 text-slate-500">Neutre</span>
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-slate-400 w-[20%]"></div>
                        </div>
                        <span className="font-medium text-slate-700">20%</span>
                    </div>
                    <div className="flex items-center gap-3 text-sm">
                        <span className="w-16 text-slate-500">Négatif</span>
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-red-400 w-[10%]"></div>
                        </div>
                        <span className="font-medium text-slate-700">10%</span>
                    </div>
                </div>
           </div>
       </div>

       {/* Reviews List */}
       <div className="bg-white rounded-2xl shadow-sm border border-slate-100 flex-1 overflow-hidden flex flex-col">
            <div className="p-6 border-b border-slate-100">
                <h3 className="font-bold text-slate-800 text-lg">Avis Récents</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {reviews.map(review => (
                    <div key={review.id} className="border border-slate-100 rounded-xl p-5 hover:bg-slate-50 transition-colors">
                        <div className="flex justify-between items-start mb-3">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
                                    {review.userName.charAt(0)}
                                </div>
                                <div>
                                    <h4 className="font-semibold text-sm text-slate-900">{review.userName}</h4>
                                    <p className="text-xs text-slate-500">Trajet #{review.rideId} • {review.date}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${
                                    review.sentiment === 'Positif' ? 'bg-emerald-100 text-emerald-700' :
                                    review.sentiment === 'Négatif' ? 'bg-red-100 text-red-700' :
                                    'bg-slate-100 text-slate-600'
                                }`}>
                                    {review.sentiment}
                                </span>
                            </div>
                        </div>
                        
                        <div className="flex mb-2">
                            {[1,2,3,4,5].map(star => (
                                <Star key={star} className={`w-3 h-3 ${star <= review.rating ? 'text-amber-400 fill-current' : 'text-slate-200'}`} />
                            ))}
                        </div>
                        
                        <p className="text-slate-600 text-sm leading-relaxed">"{review.comment}"</p>
                    </div>
                ))}
            </div>
       </div>
    </div>
  );
};

export default ReviewsPanel;