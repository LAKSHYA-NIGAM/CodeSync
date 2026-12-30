import {useState} from "react";
import { useNavigate } from "react-router-dom";
import { API_URL } from "./socket";
function Register() {
    const navigate= useNavigate();
    const [username, setUsername] = useState("");
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    async function handleRegister(e) {
        e.preventDefault();

        try {

            const response = await fetch(
                `${API_URL}/api/auth/register`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        username,
                        name,
                        email,
                        password
                    })
                }
            );

            const data = await response.json();

            console.log("Register response:", data);

            if (!response.ok) {
                alert(data.message);
                return;
            }

            localStorage.setItem("token", data.token);

            navigate("/dashboard");

        } catch (error) {

            console.log(error);
            alert("Something went wrong");

        }
    }

    return (
        <div className="h-screen flex items-center justify-center bg-gray-950 text-white">

            <form
                onSubmit={handleRegister}
                className="w-96 bg-gray-900 p-6 rounded-lg"
            >

                <h1 className="text-2xl font-bold mb-6">
                    Create CodeSync Account
                </h1>

                <input
                    type="text"
                    placeholder="Username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full mb-4 px-3 py-2 bg-gray-800 rounded"
                />

                <input
                    type="text"
                    placeholder="Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full mb-4 px-3 py-2 bg-gray-800 rounded"
                />

                <input
                    type="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full mb-4 px-3 py-2 bg-gray-800 rounded"
                />

                <input
                    type="password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full mb-4 px-3 py-2 bg-gray-800 rounded"
                />

                <button
                    type="submit"
                    className="w-full py-2 bg-blue-600 rounded hover:bg-blue-700"
                >
                    Create Account
                </button>

            </form>

        </div>
    );
}

export default Register;