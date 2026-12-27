import { facesOf } from "../../../data/faces.js";
import Choices from "./Choices.jsx";
import { changeFaces, useFaces } from "./faces.js";

const WHICH = { first: 1, second: 2 };
const nameOf = face => (face === 2 ? "second" : "first");

// For a head with two faces: the one that is seen, and the one it turns to when it fights
//   onFight()   shows what the fighting face looks like
export default function FaceChoice({ figure, onFight }) {
  const { problem } = useFaces();
  if (figure.faces !== 2) return null;
  const { front, fight } = facesOf(figure.id);
  return (
    <div className="f3-faces">
      <Choices label="Face in front" options={Object.keys(WHICH)} value={nameOf(front)} onPick={name => WHICH[name] !== front && changeFaces(figure, { front: WHICH[name] })} />
      <Choices
        label="Face in fights"
        options={Object.keys(WHICH)}
        value={nameOf(fight)}
        onPick={name => {
          if (WHICH[name] !== fight) changeFaces(figure, { fight: WHICH[name] });
          onFight();
        }}
      />
      {problem && <p className="ed-hint ed-hint--warn" role="status">{problem}</p>}
    </div>
  );
}
