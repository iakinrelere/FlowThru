
const API_URL = "http://localhost:3000/api/orders";

const pickupDiv = document.getElementById("pickup-orders");

let isLoading = false;
let isUpdating = false;

async function loadPickupOrders() {

    if (isLoading || isUpdating) return;

    isLoading = true;

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Could not retrieve orders");
        }

        const orders = await response.json();

        if (isUpdating) return;

        pickupDiv.innerHTML = "";

        const pickupOrders = orders.filter(function(order) {
            return order.status === "Sent to Pickup" &&
                   order.order_type === "Drive-Thru";
        }).sort(function(a, b) {
            return new Date(a.sent_to_pickup_at || a.created_at) -
                   new Date(b.sent_to_pickup_at || b.created_at);
        });

        if (pickupOrders.length === 0) {
            pickupDiv.textContent = "No orders at pickup window.";
            return;
        }

        pickupOrders.forEach(function(order, index) {

            let div = document.createElement("div");

            let items = order.items.map(function(item) {
                return item.name;
            }).join(", ");

            let hasFood = order.items.some(function(item) {
                return item.category === "Food";
            });

            let hasDrinks = order.items.some(function(item) {
                return item.category === "Drinks";
            });

            let foodReady = !hasFood || order.bagged;
            let drinksReady = !hasDrinks || order.drinks_ready;

            let allReady = foodReady && drinksReady;

            div.innerHTML = `
                <h2>Queue Position: ${index + 1}</h2>
                <h3 class="customer"></h3>
                <p class="car"></p>
                <p>Lane: ${order.lane || "Cash Cart"}</p>
                <p class="items"></p>
                <p>Total: $${Number(order.total).toFixed(2)}</p>
                <p class="food-status"></p>
                <p class="drink-status"></p>
                <button class="complete-order">
                    Complete Order
                </button>
                <hr>
            `;

            div.querySelector(".customer").textContent =
                "Customer: " + order.customer_name;

            div.querySelector(".car").textContent =
                "Car: " + (order.car_description || "Not provided");

            div.querySelector(".items").textContent =
                "Items: " + (items || "No items recorded");

            div.querySelector(".food-status").textContent =
                "Food: " + (!hasFood ? "Not ordered" :
                foodReady ? "Bagged" : "Preparing");

            div.querySelector(".drink-status").textContent =
                "Drinks: " + (!hasDrinks ? "Not ordered" :
                drinksReady ? "Ready" : "Preparing");

            let button = div.querySelector(".complete-order");

            button.disabled = !allReady;

            button.onclick = async function() {

                if (isUpdating) return;

                isUpdating = true;
                button.disabled = true;

                try {
                    const response = await fetch(
                        `${API_URL}/${order.id}/status`,
                        {
                            method: "PATCH",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                status: "Completed"
                            })
                        }
                    );

                    if (!response.ok) {
                        throw new Error("Could not complete order");
                    }

                    alert("Order completed!");

                } catch (error) {
                    console.error(error);
                    alert("Could not complete order.");
                    button.disabled = !allReady;

                } finally {
                    isUpdating = false;
                    loadPickupOrders();
                }
            };

            pickupDiv.appendChild(div);
        });

    } catch (error) {
        console.error(error);
        pickupDiv.textContent = "Could not load pickup orders.";

    } finally {
        isLoading = false;
    }
}

loadPickupOrders();

// Automatically refresh every 3 seconds
setInterval(loadPickupOrders, 3000);
