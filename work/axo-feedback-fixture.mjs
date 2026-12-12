// These browser tests should also exercise news preferences without live publisher feeds.
export async function showFeedbackArticle(page) {
 await page.evaluate(()=>{
  const at=Date.now();
  const article={id:'news-feedback-fixture',title:'Testing network activity',excerpt:'A dated update on activity.',
   url:'https://example.org/fixture',sourceId:'fixture',source:'Fixture publisher',kind:'news',
   topics:[],chains:['solana'],chainMatches:[],duplicateSources:[],promotional:false,publishedAt:at-30000,
   firstSeenAt:at-20000,fetchedAt:at-10000,dateStatus:'published'};
  snapshot.feeds.news={status:'live',receivedAt:at,data:{items:[article],sources:[],analytics:{topics:[],timeline:[]}}};
  axoGoStream({type:'news'});render(true);
 });
}
