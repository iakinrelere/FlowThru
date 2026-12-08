
const API_URL = "http://localhost:3000/api/orders";

const orderDiv = document.getElementById("stored-orders");

let isLoading = false;
let isUpdating = false;

const selectedPayments = new Map();

// Retrieve orders from PostgreSQL
async function loadOrders() {

    if (isLoading || isUpdating) return;

    if (document.activeElement?.classList.contains("payment-method")) {
        return;
    }

    isLoading = true;

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Could not retrieve orders");
        }

        const orders = await response.json();

        if (isUpdating ||
            document.activeElement?.classList.contains("payment-method")) {
            return;
        }

        orderDiv.innerHTML = "";

        const driveThruOrders = orders.filter(function(order) {
            return order.order_type === "Drive-Thru" &&
                   order.status === "Stored";
        });

        if (driveThruOrders.length === 0) {
            orderDiv.textContent = "No stored orders yet.";
            return;
        }

        driveThruOrders.forEach(function(order) {

            let div = document.createElement("div");

            div.innerHTML = `
                <h3 class="customer"></h3>
                <p class="car"></p>
                <p>Lane: ${order.lane || "Cash Cart"}</p>
                <p>Total: $${Number(order.total).toFixed(2)}</p>
                <p>Status: ${order.status}</p>

                <p class="payment-status"></p>

                <label>Payment Method:</label>

                <select class="payment-method">
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                </select>

                <button class="pay-order">
                    Process Payment
                </button>

                <button class="send-order">
                    Send to Pickup Window
                </button>

                <hr>
            `;

            div.querySelector(".customer").textContent =
                "Customer: " + order.customer_name;

            div.querySelector(".car").textContent =
                "Car: " + (order.car_description || "Not provided");

            div.querySelector(".payment-status").textContent =
                "Payment Status: " +
                (order.paid ? "Paid (" + order.payment_method + ")" : "Unpaid");

            const paymentMethod = div.querySelector(".payment-method");
            const payButton = div.querySelector(".pay-order");
            const sendButton = div.querySelector(".send-order");

            paymentMethod.disabled = order.paid;
            payButton.disabled = order.paid;
            sendButton.disabled = !order.paid;

            // Preserve selected payment method
            paymentMethod.value =
                selectedPayments.get(order.id) || "Cash";

            paymentMethod.onchange = function() {
                selectedPayments.set(order.id, paymentMethod.value);
            };

            if (order.paid) {
                paymentMethod.value = order.payment_method;
                payButton.textContent = "Payment Received";
            }

            // Process payment
            payButton.onclick = async function() {

                if (isUpdating) return;

                isUpdating = true;

                payButton.disabled = true;
                paymentMethod.disabled = true;

                try {
                    const response = await fetch(
                        `${API_URL}/${order.id}/payment`,
                        {
                            method: "PATCH",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                paymentMethod: paymentMethod.value
                            })
                        }
                    );

                    if (!response.ok) {
                        throw new Error("Could not process payment");
                    }

                    selectedPayments.delete(order.id);

                    alert("Payment received successfully!");

                } catch (error) {
                    console.error(error);
                    alert("Could not process payment.");

                    payButton.disabled = false;
                    paymentMethod.disabled = false;

                } finally {
                    isUpdating = false;
                    loadOrders();
                }
            };

            // Send paid order to pickup
            sendButton.onclick = async function() {

                if (isUpdating) return;

                isUpdating = true;

                sendButton.disabled = true;

                try {
                    const response = await fetch(
                        `${API_URL}/${order.id}/status`,
                        {
                            method: "PATCH",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                status: "Sent to Pickup"
                            })
                        }
                    );

                    if (!response.ok) {
                        throw new Error("Could not update order");
                    }

                    selectedPayments.delete(order.id);

                    alert("Order sent to pickup window!");

                } catch (error) {
                    console.error(error);
                    alert("Could not update order.");

                    sendButton.disabled = false;

                } finally {
                    isUpdating = false;
                    loadOrders();
                }
            };

            orderDiv.appendChild(div);
        });

    } catch (error) {
        console.error(error);
        orderDiv.textContent = "Could not load orders.";

    } finally {
        isLoading = false;
    }
}

loadOrders();

// Automatically refresh every 3 seconds
setInterval(loadOrders, 3000);
