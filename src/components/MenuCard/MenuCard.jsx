import "./MenuCard.css";
import { useNavigate } from "react-router-dom";

function MenuCard({ icon, title, description, route }) {
  const navigate = useNavigate();

  return (
    <div className="menu-card" onClick={() => navigate(route)}>
      <div className="menu-card-icon">{icon}</div>

      <div className="menu-card-info">
        <h2 className="menu-card-title">{title}</h2>

        <p className="menu-card-description">{description}</p>
      </div>
    </div>
  );
}

export default MenuCard;
