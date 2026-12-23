export default function Media({ item, onOpen }) {
  if (item.kind === 'video') {
    // #t=0.1 은 모바일에서도 첫 장면이 미리 보이게 한다
    return (
      <div className="media">
        <video src={`${item.url}#t=0.1`} controls playsInline preload="metadata" />
      </div>
    );
  }
  const image = <img src={item.url} alt={item.title || '떡밥 사진'} loading="lazy" />;
  if (!onOpen) return <div className="media">{image}</div>;
  return (
    <button type="button" className="media" onClick={() => onOpen(item)} aria-label="크게 보기">
      {image}
    </button>
  );
}
