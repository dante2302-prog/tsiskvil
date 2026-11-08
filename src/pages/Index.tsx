import { Navigate } from "react-router-dom";

// Keep old bookmarks working without mounting the legacy module grid and clock.
const Index = () => <Navigate to="/employee-portal" replace />;

export default Index;
