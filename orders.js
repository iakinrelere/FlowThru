
let currentOrder = [];
let total = 0;

// Display menu items
const menuDiv = document.getElementById("menu-items");

menu.forEach(function(item) {
    let button = document.createElement("button");

    button.textContent = item.name + " - $" + item.price.toFixed(2);

    button.onclick = function() {
        addItem(item);
    };

    menuDiv.appendChild(button);
});

// Add an item to the order
function addItem(item) {
    currentOrder.push(item);
    total += item.price;

    displayOrder();
}

// Display current order
function displayOrder() {
    const orderDiv = document.getElementById("order-items");

    orderDiv.innerHTML = "";

    currentOrder.forEach(function(item) {
        let p = document.createElement("p");

        p.textContent = item.name + " - $" + item.price.toFixed(2);

        orderDiv.appendChild(p);
    });

    document.getElementById("total").textContent = total.toFixed(2);
}

// Save the order to PostgreSQL
document.getElementById("store-order").onclick = async function() {

    if (currentOrder.length === 0) {
        alert("Please select an item first.");
        return;
    }

    let customerName = document.getElementById("customerName").value.trim();

    let carDescription = document.getElementById("carDescription").value.trim();

    if (customerName === "" || carDescription === "") {
        alert("Please enter the customer name and car description.");
        return;
    }

    let order = {
        customerName: customerName,
        carDescription: carDescription,
        lane: laneNumber,
        type: "Drive-Thru",
        items: currentOrder,
        total: total,
        status: "Stored"
    };

    const storeButton = document.getElementById("store-order");
    storeButton.disabled = true;

    try {
        const response = await fetch("http://localhost:3000/api/orders", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(order)
        });

        if (!response.ok) {
            throw new Error("Could not save order");
        }

        const savedOrder = await response.json();

        console.log("Saved order:", savedOrder);

        alert("Order stored successfully!");

        currentOrder = [];
        total = 0;

        document.getElementById("customerName").value = "";
        document.getElementById("carDescription").value = "";

        displayOrder();

    } catch (error) {
        console.error(error);
        alert("Could not save order. Please try again.");
    } finally {
        storeButton.disabled = false;
    }
};
