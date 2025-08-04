const { task } = require("hardhat/config")

task("interact-fundme", "interact with fundme contract")
    .addParam("addr", "fundme contract address")
    .setAction(async(taskArgs, hre) => {
        const fundMeFactory = await ethers.getContractFactory("FundMe")
        const funMe = fundMeFactory.attach(taskArgs.addr)

        //init 2 accounts
        const [firstAccount, secondAccount] = await ethers.getSigners();//getSigners()可以获取配置在hardhat.config.js中的账户
        
        //fund contract with first account
        const fundTx = await fundMe.fund({value: ethers.parseEther("0.5")})
        await fundTx.wait()
        
        //check balance of contract
        const balanceOfContract = await ethers.provider.getBalance(fundMe.target)
        console.log(`Balance of the contract is ${balanceOfContract}`);
        
        //fund contract with second account
        //想用第二个账户secondAccount则必须写connect(secondAccount)，否则默认为firstAccount
        const fundTxWithSecondAAccount = await fundMe.connect(secondAccount).fund({value: ethers.parseEther("0.5")})
        await fundTxWithSecondAAccount.wait()

        //check balance of contract
        const balanceOfContractAfterSecondFund = await ethers.provider.getBalance(fundMe.target)
        console.log(`Balance of the contract is ${balanceOfContractAfterSecondFund}`);

        //check mapping fundersToAmount
        const firstAccountbalanceInFundMe = await fundMe.fundersToAmount(firstAccount.address)
        const secondAccountbalanceInFundMe = await fundMe.fundersToAmount(secondAccount.address)
        console.log(`Balance of first account ${firstAccount.address} is ${firstAccountbalanceInFundMe}`);
        console.log(`Balance of second account ${secondAccount.address} is ${secondAccountbalanceInFundMe}`);
    })

module.exports = {}